package com.cultivation.app.service;

import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.BadJwtException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.cultivation.app.dto.AuthResponse;
import com.cultivation.app.entity.User;
import com.cultivation.app.exception.ApiException;
import com.cultivation.app.repository.UserRepository;

/**
 * Signs a farmer in with an ID token from WSO2 Identity Server.
 *
 * The same pattern as {@link GoogleAuthService}: the browser signs in at IS,
 * then posts the ID token here. That token is untrusted input until it has
 * been checked against IS's published keys, with the issuer, audience and
 * expiry confirmed. Without those checks anyone could post a hand-written
 * token naming any email address and be logged in as that user.
 */
@Service
public class Wso2AuthService {

    private static final Logger log = LoggerFactory.getLogger(Wso2AuthService.class);

    private final UserRepository userRepository;
    private final AuthTokenService authTokenService;
    private final MailService mailService;
    private final String baseUrl;
    private final String clientId;
    private final JwtDecoder decoder;

    public Wso2AuthService(UserRepository userRepository,
                           AuthTokenService authTokenService,
                           MailService mailService,
                           @Value("${app.wso2.base-url:}") String baseUrl,
                           @Value("${app.wso2.client-id:}") String clientId,
                           @Value("${app.wso2.issuer:}") String issuer,
                           @Value("${app.wso2.jwks-uri:}") String jwksUri) {
        this.userRepository = userRepository;
        this.authTokenService = authTokenService;
        this.mailService = mailService;
        this.baseUrl = stripTrailingSlash(baseUrl.trim());
        this.clientId = clientId.trim();
        this.decoder = this.baseUrl.isEmpty() || this.clientId.isEmpty()
            ? null
            : buildDecoder(this.baseUrl, this.clientId, issuer.trim(), jwksUri.trim());
    }

    /**
     * IS publishes its signing keys at /oauth2/jwks and names itself
     * {base}/oauth2/token in the tokens it issues. Both can be overridden for
     * a tenant or a proxy whose URLs differ; the console's Info tab shows the
     * real values. Nothing is fetched here: the keys are downloaded on the
     * first sign-in, so the backend starts even while IS is down.
     */
    private static JwtDecoder buildDecoder(String base, String clientId, String issuer, String jwksUri) {
        String iss = issuer.isEmpty() ? base + "/oauth2/token" : issuer;
        String jwks = jwksUri.isEmpty() ? base + "/oauth2/jwks" : jwksUri;

        NimbusJwtDecoder decoder = NimbusJwtDecoder.withJwkSetUri(jwks).build();
        // Signature and expiry alone are not enough: a token IS minted for some
        // other application on the same server must not sign anyone in here.
        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(
            JwtValidators.createDefaultWithIssuer(iss),
            audienceValidator(clientId)));
        return decoder;
    }

    /**
     * The token must name this app's client id in its audience. When it names
     * several audiences, OIDC puts the requesting client in azp, so that has
     * to be this app too.
     */
    static OAuth2TokenValidator<Jwt> audienceValidator(String clientId) {
        return jwt -> {
            List<String> audience = jwt.getAudience();
            String azp = jwt.getClaimAsString("azp");
            boolean forUs = audience != null && audience.contains(clientId)
                && (azp == null || azp.equals(clientId));
            return forUs
                ? OAuth2TokenValidatorResult.success()
                : OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token",
                    "The token was not issued to this application (aud " + audience + ", azp " + azp + ")",
                    null));
        };
    }

    private static String stripTrailingSlash(String url) {
        return url.endsWith("/") ? url.substring(0, url.length() - 1) : url;
    }

    /** Blank unless WSO2 is fully configured, so the frontend hides the button. */
    public String getBaseUrl() {
        return decoder == null ? "" : baseUrl;
    }

    public String getClientId() {
        return decoder == null ? "" : clientId;
    }

    @Transactional
    public AuthResponse signIn(String idToken) {
        if (decoder == null) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,
                "WSO2 sign-in is not configured on this server");
        }

        Jwt jwt = verify(idToken);

        String wso2Id = jwt.getSubject();
        String email = jwt.getClaimAsString("email");
        email = email == null ? null : email.trim().toLowerCase();
        boolean emailVerified = isTrue(jwt.getClaims().get("email_verified"));

        if (wso2Id == null || wso2Id.isBlank()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid WSO2 sign-in token");
        }
        if (email == null || email.isBlank()) {
            // Usually the application in the IS console is not sharing the
            // Email attribute (User Attributes tab).
            throw new ApiException(HttpStatus.BAD_REQUEST, "Your WSO2 account has no email");
        }

        // Returning user: matched on the subject, which stays the same even if
        // they change the email on their WSO2 account.
        User user = userRepository.findByWso2Id(wso2Id).orElse(null);

        if (user == null) {
            User existing = userRepository.findByEmail(email).orElse(null);
            if (existing != null) {
                // Linking to an account that already exists is only safe when
                // IS vouches for the address. Otherwise anyone who can create
                // a WSO2 user could claim someone else's email and their farm.
                if (!emailVerified) {
                    throw new ApiException(HttpStatus.FORBIDDEN,
                        "This email already has an AgroMaster account, and your WSO2 account "
                        + "has not verified it. Sign in with your password instead.");
                }
                existing.setWso2Id(wso2Id);
                user = userRepository.save(existing);
                log.info("Linked WSO2 account to existing user {}", email);
            } else {
                user = createUser(wso2Id, email, displayName(jwt, email));
            }
        }

        return authTokenService.issue(user);
    }

    private Jwt verify(String idToken) {
        if (idToken == null || idToken.isBlank()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Missing WSO2 ID token");
        }
        try {
            return decoder.decode(idToken);
        } catch (BadJwtException ex) {
            // Wrong issuer, wrong audience, expired, bad signature, or not a
            // JWT at all. The reason goes to the log, not to the caller.
            log.warn("WSO2 token rejected: {}", ex.getMessage());
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid WSO2 sign-in token");
        } catch (JwtException ex) {
            // The token could not be checked at all: most often IS is down, or
            // Java does not trust its certificate ("PKIX path building failed").
            log.warn("Could not verify WSO2 token: {}", ex.getMessage());
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE,
                "Could not reach WSO2 Identity Server to check the sign-in. Please try again.");
        }
    }

    /** IS sends email_verified as a boolean, or as the string "true" in some setups. */
    private static boolean isTrue(Object claim) {
        return Boolean.TRUE.equals(claim) || "true".equalsIgnoreCase(String.valueOf(claim));
    }

    /** IS sends First Name and Last Name as given_name and family_name, and name only sometimes. */
    private static String displayName(Jwt jwt, String email) {
        String name = jwt.getClaimAsString("name");
        if (name != null && !name.isBlank()) {
            return name.trim();
        }
        String given = jwt.getClaimAsString("given_name");
        String family = jwt.getClaimAsString("family_name");
        String joined = ((given == null ? "" : given.trim()) + " " + (family == null ? "" : family.trim())).trim();
        return joined.isEmpty() ? email.split("@")[0] : joined;
    }

    /**
     * No password is set: the account is WSO2-only until the farmer chooses
     * one through the password reset flow, after which both work.
     */
    private User createUser(String wso2Id, String email, String name) {
        User user = new User();
        user.setWso2Id(wso2Id);
        user.setEmail(email);
        user.setFullName(name.length() > 100 ? name.substring(0, 100) : name);
        user.setAuthProvider("WSO2");
        user.setThemePreference("LIGHT");
        user.setDesktopMode(false);
        user.setReminderEmailsEnabled(true);

        User saved = userRepository.save(user);
        mailService.sendWelcome(saved.getEmail(), saved.getFullName());
        log.info("Created account for {} via WSO2", email);
        return saved;
    }
}

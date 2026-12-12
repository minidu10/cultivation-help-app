package com.cultivation.app.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Date;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.ResultActions;

import com.cultivation.app.support.IntegrationTest;
import com.nimbusds.jose.JOSEObjectType;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.JWKSet;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.sun.net.httpserver.HttpServer;

/**
 * WSO2 sign-in against a stand-in for Identity Server: a local HTTP server
 * publishes a JWKS, and the tests sign ID tokens with the matching key, the
 * same shape IS 7 issues. Every check the backend makes on a real IS token
 * (signature, issuer, audience, expiry) runs here unchanged.
 */
class Wso2SignInIntegrationTest extends IntegrationTest {

    private static final String CLIENT_ID = "agromaster-test-client";
    private static final RSAKey IS_KEY = generateKey();
    private static final RSAKey OTHER_KEY = generateKey();
    private static final HttpServer IS = startJwksServer();
    private static final String BASE_URL = "http://localhost:" + IS.getAddress().getPort();
    private static final String ISSUER = BASE_URL + "/oauth2/token";

    @DynamicPropertySource
    static void wso2(DynamicPropertyRegistry registry) {
        registry.add("app.wso2.base-url", () -> BASE_URL + "/");
        registry.add("app.wso2.client-id", () -> CLIENT_ID);
    }

    @AfterAll
    static void stopIs() {
        IS.stop(0);
    }

    // ------------------------------------------------------------- happy path

    @Test
    void configTellsTheLoginPageWso2IsOn() throws Exception {
        mockMvc.perform(get("/api/auth/config"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.wso2Enabled").value(true))
            .andExpect(jsonPath("$.wso2BaseUrl").value(BASE_URL))
            .andExpect(jsonPath("$.wso2ClientId").value(CLIENT_ID));
    }

    @Test
    void aNewWso2UserGetsAnAccountAndNormalTokens() throws Exception {
        String email = uniqueEmail();
        String body = signIn(token(claims(UUID.randomUUID().toString(), email)
                .claim("given_name", "Nimal")
                .claim("family_name", "Perera")))
            .andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();

        Session session = session(body);
        getAs(session, "/api/users/me")
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.email").value(email))
            .andExpect(jsonPath("$.fullName").value("Nimal Perera"))
            .andExpect(jsonPath("$.authProvider").value("WSO2"))
            .andExpect(jsonPath("$.hasPassword").value(false))
            .andExpect(jsonPath("$.googleLinked").value(false));
    }

    @Test
    void aReturningUserIsFoundBySubjectEvenAfterChangingEmail() throws Exception {
        String subject = UUID.randomUUID().toString();
        String first = signIn(token(claims(subject, uniqueEmail()))).andReturn().getResponse().getContentAsString();
        String second = signIn(token(claims(subject, uniqueEmail()))).andExpect(status().isOk())
            .andReturn().getResponse().getContentAsString();

        assertThat(session(second).email()).isEqualTo(session(first).email());
    }

    @Test
    void emailIsMatchedCaseInsensitively() throws Exception {
        String email = uniqueEmail();
        signIn(token(claims(UUID.randomUUID().toString(), email.toUpperCase())))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.email").value(email));
    }

    // ------------------------------------------------------ linking accounts

    @Test
    void anExistingAccountIsLinkedOnlyWhenIsHasVerifiedTheEmail() throws Exception {
        Session local = register();
        String subject = UUID.randomUUID().toString();

        signIn(token(claims(subject, local.email()))).andExpect(status().isForbidden());

        signIn(token(claims(subject, local.email()).claim("email_verified", true)))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.email").value(local.email()));

        // Linking adds a way in; the password keeps working.
        login(local.email(), PASSWORD);
        getAs(local, "/api/users/me").andExpect(jsonPath("$.authProvider").value("LOCAL"));
    }

    @Test
    void emailVerifiedSentAsAStringIsUnderstood() throws Exception {
        Session local = register();
        signIn(token(claims(UUID.randomUUID().toString(), local.email()).claim("email_verified", "true")))
            .andExpect(status().isOk());
    }

    @Test
    void passwordLoginToAWso2OnlyAccountSaysToUseWso2() throws Exception {
        String email = uniqueEmail();
        signIn(token(claims(UUID.randomUUID().toString(), email))).andExpect(status().isOk());

        perform(post("/api/auth/login"), Map.of("email", email, "password", PASSWORD), null)
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.message").value(
                "This account uses WSO2 sign-in. Use the WSO2 button, or reset your password to set one."));
    }

    // ------------------------------------------------------- refused tokens

    @Test
    void aTokenForAnotherApplicationIsRefused() throws Exception {
        signIn(token(claims(UUID.randomUUID().toString(), uniqueEmail()).audience("some-other-app")))
            .andExpect(status().isUnauthorized())
            .andExpect(jsonPath("$.message").value("Invalid WSO2 sign-in token"));
    }

    @Test
    void aTokenAuthorizedForAnotherClientIsRefused() throws Exception {
        signIn(token(claims(UUID.randomUUID().toString(), uniqueEmail())
                .audience(List.of(CLIENT_ID, "some-other-app"))
                .claim("azp", "some-other-app")))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void aTokenFromAnotherIssuerIsRefused() throws Exception {
        signIn(token(claims(UUID.randomUUID().toString(), uniqueEmail()).issuer("https://evil.example/oauth2/token")))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void anExpiredTokenIsRefused() throws Exception {
        Instant hourAgo = Instant.now().minusSeconds(3600);
        signIn(token(claims(UUID.randomUUID().toString(), uniqueEmail())
                .issueTime(Date.from(hourAgo.minusSeconds(3600)))
                .expirationTime(Date.from(hourAgo))))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void aTokenSignedWithAnotherKeyIsRefused() throws Exception {
        signIn(sign(claims(UUID.randomUUID().toString(), uniqueEmail()).build(), OTHER_KEY))
            .andExpect(status().isUnauthorized());
    }

    @Test
    void garbageIs401NotAServerError() throws Exception {
        signIn("not-a-jwt").andExpect(status().isUnauthorized());
    }

    @Test
    void aMissingTokenIs400() throws Exception {
        perform(post("/api/auth/wso2"), Map.of(), null)
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.fieldErrors.idToken").exists());
    }

    @Test
    void aTokenWithoutAnEmailExplainsWhy() throws Exception {
        JWTClaimsSet.Builder noEmail = claims(UUID.randomUUID().toString(), uniqueEmail()).claim("email", null);
        signIn(token(noEmail))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").value("Your WSO2 account has no email"));
    }

    // ---------------------------------------------------------------- helpers

    private ResultActions signIn(String idToken) throws Exception {
        return perform(post("/api/auth/wso2"), Map.of("idToken", idToken), null);
    }

    /** The claims IS 7 puts in an ID token for an SPA, with email shared. */
    private static JWTClaimsSet.Builder claims(String subject, String email) {
        Instant now = Instant.now();
        return new JWTClaimsSet.Builder()
            .issuer(ISSUER)
            .subject(subject)
            .audience(CLIENT_ID)
            .claim("azp", CLIENT_ID)
            .issueTime(Date.from(now))
            .expirationTime(Date.from(now.plusSeconds(3600)))
            .claim("email", email);
    }

    private static String token(JWTClaimsSet.Builder claims) {
        return sign(claims.build(), IS_KEY);
    }

    private static String sign(JWTClaimsSet claims, RSAKey key) {
        try {
            SignedJWT jwt = new SignedJWT(
                new JWSHeader.Builder(JWSAlgorithm.RS256).keyID(key.getKeyID()).type(JOSEObjectType.JWT).build(),
                claims);
            jwt.sign(new RSASSASigner(key));
            return jwt.serialize();
        } catch (Exception ex) {
            throw new IllegalStateException(ex);
        }
    }

    private static RSAKey generateKey() {
        try {
            return new RSAKeyGenerator(2048).keyID(UUID.randomUUID().toString()).generate();
        } catch (Exception ex) {
            throw new IllegalStateException(ex);
        }
    }

    /** Serves only IS's public key, at the path IS publishes it. */
    private static HttpServer startJwksServer() {
        try {
            HttpServer server = HttpServer.create(new InetSocketAddress("localhost", 0), 0);
            byte[] jwks = new JWKSet(IS_KEY.toPublicJWK()).toString().getBytes(StandardCharsets.UTF_8);
            server.createContext("/oauth2/jwks", exchange -> {
                exchange.getResponseHeaders().add("Content-Type", "application/json");
                exchange.sendResponseHeaders(200, jwks.length);
                try (OutputStream out = exchange.getResponseBody()) {
                    out.write(jwks);
                }
            });
            server.start();
            return server;
        } catch (Exception ex) {
            throw new IllegalStateException(ex);
        }
    }
}

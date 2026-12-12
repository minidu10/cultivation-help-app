package com.cultivation.app.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;

import java.time.Instant;
import java.util.Date;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

import com.cultivation.app.exception.ApiException;
import com.cultivation.app.repository.UserRepository;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jose.jwk.RSAKey;
import com.nimbusds.jose.jwk.gen.RSAKeyGenerator;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;

class Wso2AuthServiceTest {

    private static Wso2AuthService service(String baseUrl, String clientId) {
        return new Wso2AuthService(mock(UserRepository.class), mock(AuthTokenService.class),
            mock(MailService.class), baseUrl, clientId, "", "");
    }

    @Test
    void blankSettingsTurnWso2Off() {
        Wso2AuthService off = service("https://localhost:9443", "");

        assertThat(off.getBaseUrl()).isEmpty();
        assertThat(off.getClientId()).isEmpty();
        assertThatThrownBy(() -> off.signIn("anything"))
            .isInstanceOfSatisfying(ApiException.class,
                ex -> assertThat(ex.getStatus()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE));
    }

    @Test
    void aTrailingSlashOnTheBaseUrlIsDropped() {
        assertThat(service("https://localhost:9443/", "client").getBaseUrl()).isEqualTo("https://localhost:9443");
    }

    /**
     * IS down, or its certificate not trusted, is not the user's fault and
     * not a bad token: it must say so instead of "invalid token" or a 500.
     */
    @Test
    void unreachableIdentityServerIs503() throws Exception {
        Wso2AuthService unreachable = service("http://localhost:1", "client");

        RSAKey key = new RSAKeyGenerator(2048).keyID("k1").generate();
        SignedJWT jwt = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.RS256).keyID("k1").build(),
            new JWTClaimsSet.Builder()
                .issuer("http://localhost:1/oauth2/token")
                .subject("someone")
                .audience("client")
                .expirationTime(Date.from(Instant.now().plusSeconds(600)))
                .build());
        jwt.sign(new RSASSASigner(key));

        assertThatThrownBy(() -> unreachable.signIn(jwt.serialize()))
            .isInstanceOfSatisfying(ApiException.class,
                ex -> assertThat(ex.getStatus()).isEqualTo(HttpStatus.SERVICE_UNAVAILABLE));
    }
}

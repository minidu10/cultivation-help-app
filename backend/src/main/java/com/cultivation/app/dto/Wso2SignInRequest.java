package com.cultivation.app.dto;

import jakarta.validation.constraints.NotBlank;

public class Wso2SignInRequest {

    /** The ID token WSO2 Identity Server issued to the browser. */
    @NotBlank(message = "WSO2 ID token is required")
    private String idToken;

    public String getIdToken() { return idToken; }
    public void setIdToken(String idToken) { this.idToken = idToken; }
}

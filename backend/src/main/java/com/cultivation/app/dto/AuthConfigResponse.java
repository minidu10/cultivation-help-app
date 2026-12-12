package com.cultivation.app.dto;

/**
 * Public auth configuration the login and register pages need before a user
 * has signed in. Served from the backend rather than baked into the frontend
 * bundle, so the client ids are entries in .env and changing them needs no rebuild.
 */
public class AuthConfigResponse {

    private final String googleClientId;
    private final boolean googleEnabled;
    private final String wso2BaseUrl;
    private final String wso2ClientId;
    private final boolean wso2Enabled;

    public AuthConfigResponse(String googleClientId, String wso2BaseUrl, String wso2ClientId) {
        this.googleClientId = googleClientId == null ? "" : googleClientId;
        this.googleEnabled = !this.googleClientId.isBlank();
        this.wso2BaseUrl = wso2BaseUrl == null ? "" : wso2BaseUrl;
        this.wso2ClientId = wso2ClientId == null ? "" : wso2ClientId;
        this.wso2Enabled = !this.wso2BaseUrl.isBlank() && !this.wso2ClientId.isBlank();
    }

    public String getGoogleClientId() { return googleClientId; }
    public boolean isGoogleEnabled() { return googleEnabled; }
    public String getWso2BaseUrl() { return wso2BaseUrl; }
    public String getWso2ClientId() { return wso2ClientId; }
    public boolean isWso2Enabled() { return wso2Enabled; }
}

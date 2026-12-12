FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html

# The image renders anything in templates/ with envsubst at startup. The filter
# restricts substitution to DOMAIN and WSO2_BASE_URL so nginx's own $variables
# survive.
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY security-headers.conf /etc/nginx/security-headers.conf
ENV NGINX_ENVSUBST_FILTER=DOMAIN|WSO2_BASE_URL

EXPOSE 80 443

# The real visitor address behind Cloudflare's proxy, and the optional old
# domain kept for installed mobile apps (see 25-legacy-domain.sh).
COPY cloudflare-realip.conf /etc/nginx/conf.d/cloudflare-realip.conf
COPY legacy-domain.conf.in /etc/nginx/legacy-domain.conf.in
COPY --chmod=755 25-legacy-domain.sh /docker-entrypoint.d/25-legacy-domain.sh

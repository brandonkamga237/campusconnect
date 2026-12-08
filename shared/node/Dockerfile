# Image commune des services Express : docker compose passe le nom du service dans SERVICE.
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY shared/node/package.json shared/node/
COPY course-service/package.json course-service/
COPY enrollment-service/package.json enrollment-service/
COPY payment-service/package.json payment-service/
COPY notification-service/package.json notification-service/
RUN npm ci --omit=dev --no-audit --no-fund
COPY shared/node/index.js shared/node/
ARG SERVICE
COPY ${SERVICE}/src ${SERVICE}/src
ENV SERVICE=${SERVICE}
USER node
HEALTHCHECK --interval=15s --timeout=5s --start-period=180s --retries=10 CMD wget -qO /dev/null http://127.0.0.1:$SERVER_PORT/actuator/health || exit 1
CMD ["sh", "-c", "exec node $SERVICE/src/index.js"]

# One image for both APIs. Each Cloud Run service passes its own entry file as the argument.
FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production

# Only what the APIs need: the shared packages and the two apps, with their production
# dependencies. The panel is served by Firebase Hosting, so it stays out of the image.
COPY package.json package-lock.json ./
COPY packages packages
COPY apps/admin-api apps/admin-api
COPY apps/config-api apps/config-api
RUN npm ci --omit=dev --workspace=apps/admin-api --workspace=apps/config-api

USER node
ENTRYPOINT ["node"]
CMD ["apps/config-api/src/main.ts"]

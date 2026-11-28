FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
# No npm dependencies, so there is nothing to install.
COPY package.json server.js ./
COPY public ./public
# Hosts such as Render/Railway/Fly inject PORT; the server reads it.
ENV HOST=0.0.0.0
EXPOSE 3000
USER node
CMD ["node", "server.js"]

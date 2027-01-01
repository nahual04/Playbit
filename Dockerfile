FROM node:22-slim
WORKDIR /app
COPY package.json server.js api.js push.js ./
COPY public ./public
RUN mkdir data && chown node data
USER node
EXPOSE 3000
CMD ["node", "--disable-warning=ExperimentalWarning", "server.js"]

FROM node:24-alpine
WORKDIR /app
COPY server.js course.js engine.js net.js net.css index.html ./
RUN mkdir /data && chown node:node /data
USER node
ENV HOST=0.0.0.0 PORT=3000 NETLAB_DB=/data/netlab.db
VOLUME ["/data"]
EXPOSE 3000
CMD ["node","server.js"]

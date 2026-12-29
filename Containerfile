# study in a container, for a computer without Node: scripts/local.sh builds and runs it, or
#   podman run --rm -v "$PWD:/course:ro" localhost/study check /course/course.json
FROM docker.io/library/node:24-alpine AS build
WORKDIR /work
COPY package.json ./
RUN npm install --no-audit --no-fund --no-package-lock --no-update-notifier
COPY LICENSE tsconfig.json vite.config.ts ./
COPY scripts/licences.mjs scripts/
COPY src src
RUN npm run build

FROM docker.io/library/node:24-alpine
COPY --from=build /work/dist /study
USER node
EXPOSE 4180
ENTRYPOINT ["node", "/study/study.mjs"]
# Inside a container, 0.0.0.0 is what a published port leads to. Publish it to 127.0.0.1.
CMD ["serve", "/course/course.json", "--host", "0.0.0.0"]

# The build context is a fresh directory emitted by stage.mjs.
ARG NODE_BASE
FROM ${NODE_BASE} AS checked
WORKDIR /candidate
COPY dist/ ./dist/
COPY tools/serve.mjs ./tools/
COPY tested.sha256 ./
# Cloud Build verifies the entire context, including this recipe and ignore
# file. Check only the payload here, and reject any unlisted files.
RUN grep -E '  (dist/|tools/)' tested.sha256 > payload.sha256 \
 && sha256sum --strict --check payload.sha256 \
 && test "$(find dist tools -mindepth 1 | wc -l)" -eq "$(wc -l < payload.sha256)" \
 && chmod 0555 dist tools && chmod 0444 dist/* tools/serve.mjs

FROM ${NODE_BASE}
WORKDIR /app
COPY --from=checked /candidate/dist/ ./dist/
COPY --from=checked /candidate/tools/serve.mjs ./tools/
ENV NODE_ENV=production PORT=8080
USER node
EXPOSE 8080
CMD ["node", "tools/serve.mjs"]

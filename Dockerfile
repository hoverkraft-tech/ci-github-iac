FROM ghcr.io/hoverkraft-tech/docker-base-images/super-linter:2.1.0@sha256:b808b89acf33518813e8efd088cde5f3d9ddf62bbccd14d6bd0124380361d33c

HEALTHCHECK --interval=5m --timeout=10s CMD ["/bin/sh", "-c", "test -d /github/home"]

# The bundled plugins live under /root, which the checkout owner cannot traverse.
USER root
RUN mv "$TFLINT_PLUGIN_DIR" /opt/tflint-plugins
ENV TFLINT_PLUGIN_DIR=/opt/tflint-plugins

ARG UID=1000
ARG GID=1000
USER ${UID}:${GID}

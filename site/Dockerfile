# The landing page (gizzycera.com) as a tiny static server. Build with this folder as the context: docker build site/
FROM nginx:1.28.0-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY . /usr/share/nginx/html
# Each page names its stylesheets and scripts with the sha256 of the files built in (?v=), so they can be cached long;
# the server's own config and the stamping script are not pages.
RUN sh /usr/share/nginx/html/stamp-versions.sh /usr/share/nginx/html \
 && rm /usr/share/nginx/html/nginx.conf /usr/share/nginx/html/stamp-versions.sh

EXPOSE 80

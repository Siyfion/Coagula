// Minimal keep-alive HTTP/1.1 fixture for the macOS/Linux benchmark and smoke scripts.
// One blocking thread per connection. Usage: local_server PORT
#include <arpa/inet.h>
#include <netinet/tcp.h>
#include <pthread.h>
#include <signal.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <strings.h>
#include <sys/socket.h>
#include <unistd.h>

static const char *STATUS_BODY = "{\"ok\":true,\"version\":23,\"items\":[{\"id\":1,\"name\":\"Ada\"},{\"id\":2,\"name\":\"Grace\"}]}";
static const char *V2_BODY = "{\"ok\":true,\"version\":24,\"items\":[{\"id\":1,\"name\":\"Ada\"},{\"id\":2,\"name\":\"Linus\"}]}";
static const char *USERS_BODY = "{\"ok\":true,\"users\":[{\"id\":1,\"name\":\"Ada\",\"role\":\"admin\"},{\"id\":2,\"name\":\"Grace\",\"role\":\"compiler\"}]}";

static void *serve(void *arg) {
    int fd = (int)(intptr_t)arg;
    char buf[65536];
    size_t have = 0;
    for (;;) {
        char *end;
        buf[have] = 0;
        while (!(end = strstr(buf, "\r\n\r\n"))) {
            if (have >= sizeof buf - 1) goto done;
            ssize_t n = read(fd, buf + have, sizeof buf - 1 - have);
            if (n <= 0) goto done;
            have += (size_t)n;
            buf[have] = 0;
        }
        size_t need = (size_t)(end + 4 - buf);
        *end = 0;
        int close_after = strcasestr(buf, "\nconnection: close") != NULL;
        const char *cl = strcasestr(buf, "\ncontent-length:");
        if (cl) need += strtoul(cl + 16, NULL, 10);
        const char *path = strchr(buf, ' ');
        path = path ? path + 1 : "";
        const char *body = !strncmp(path, "/v2/", 4) ? V2_BODY
                         : !strncmp(path, "/v1/users", 9) ? USERS_BODY : STATUS_BODY;
        if (need >= sizeof buf) goto done;
        while (have < need) {
            ssize_t n = read(fd, buf + have, sizeof buf - 1 - have);
            if (n <= 0) goto done;
            have += (size_t)n;
        }
        char out[1024];
        int len = snprintf(out, sizeof out,
            "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: %zu\r\n%s\r\n%s",
            strlen(body), close_after ? "Connection: close\r\n" : "", body);
        for (int off = 0; off < len;) {
            ssize_t n = write(fd, out + off, (size_t)(len - off));
            if (n <= 0) goto done;
            off += (int)n;
        }
        if (close_after) goto done;
        memmove(buf, buf + need, have - need);
        have -= need;
    }
done:
    close(fd);
    return NULL;
}

int main(int argc, char **argv) {
    signal(SIGPIPE, SIG_IGN);
    int one = 1, s = socket(AF_INET, SOCK_STREAM, 0);
    setsockopt(s, SOL_SOCKET, SO_REUSEADDR, &one, sizeof one);
    struct sockaddr_in a = {.sin_family = AF_INET, .sin_port = htons((uint16_t)atoi(argc > 1 ? argv[1] : "19888"))};
    a.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
    if (bind(s, (struct sockaddr *)&a, sizeof a) || listen(s, 1024)) { perror("local_server"); return 1; }
    for (;;) {
        int fd = accept(s, NULL, NULL);
        if (fd < 0) continue;
        setsockopt(fd, IPPROTO_TCP, TCP_NODELAY, &one, sizeof one);
        pthread_t t;
        if (pthread_create(&t, NULL, serve, (void *)(intptr_t)fd)) close(fd);
        else pthread_detach(t);
    }
}

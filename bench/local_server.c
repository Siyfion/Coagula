// Minimal keep-alive HTTP/1.1 fixture for the macOS/Linux/Windows benchmark and smoke scripts.
// One blocking thread per connection. Usage: local_server PORT
#ifdef _WIN32
#define _CRT_SECURE_NO_WARNINGS
#include <winsock2.h>
#include <ws2tcpip.h>
#include <process.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#ifdef _MSC_VER
#pragma comment(lib, "ws2_32.lib")
#endif
typedef SOCKET sock_t;
typedef int socklen_t;
#define INVALID_SOCK INVALID_SOCKET
static void sock_close(sock_t s) { closesocket(s); }
static int sock_read(sock_t s, char *b, size_t n) { return recv(s, b, (int)n, 0); }
static int sock_write(sock_t s, const char *b, size_t n) { return send(s, b, (int)n, 0); }
static const char *find_ci(const char *hay, const char *needle) {
    size_t nl = strlen(needle);
    if (!nl) return hay;
    for (const char *p = hay; *p; p++) {
        if (_strnicmp(p, needle, nl) == 0) return p;
    }
    return NULL;
}
#else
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
typedef int sock_t;
#define INVALID_SOCK (-1)
static void sock_close(sock_t s) { close(s); }
static ssize_t sock_read(sock_t s, char *b, size_t n) { return read(s, b, n); }
static ssize_t sock_write(sock_t s, const char *b, size_t n) { return write(s, b, n); }
static const char *find_ci(const char *hay, const char *needle) { return strcasestr(hay, needle); }
#endif

static const char *STATUS_BODY = "{\"ok\":true,\"version\":23,\"items\":[{\"id\":1,\"name\":\"Ada\"},{\"id\":2,\"name\":\"Grace\"}]}";
static const char *V2_BODY = "{\"ok\":true,\"version\":24,\"items\":[{\"id\":1,\"name\":\"Ada\"},{\"id\":2,\"name\":\"Linus\"}]}";
static const char *USERS_BODY = "{\"ok\":true,\"users\":[{\"id\":1,\"name\":\"Ada\",\"role\":\"admin\"},{\"id\":2,\"name\":\"Grace\",\"role\":\"compiler\"}]}";

static void serve_conn(sock_t fd) {
    char buf[65536];
    size_t have = 0;
    for (;;) {
        char *end;
        buf[have] = 0;
        while (!(end = strstr(buf, "\r\n\r\n"))) {
            if (have >= sizeof buf - 1) goto done;
            int n = (int)sock_read(fd, buf + have, sizeof buf - 1 - have);
            if (n <= 0) goto done;
            have += (size_t)n;
            buf[have] = 0;
        }
        size_t need = (size_t)(end + 4 - buf);
        *end = 0;
        int close_after = find_ci(buf, "\nconnection: close") != NULL;
        const char *cl = find_ci(buf, "\ncontent-length:");
        if (cl) need += strtoul(cl + 16, NULL, 10);
        const char *path = strchr(buf, ' ');
        path = path ? path + 1 : "";
        const char *body = !strncmp(path, "/v2/", 4) ? V2_BODY
                         : !strncmp(path, "/v1/users", 9) ? USERS_BODY : STATUS_BODY;
        if (need >= sizeof buf) goto done;
        while (have < need) {
            int n = (int)sock_read(fd, buf + have, sizeof buf - 1 - have);
            if (n <= 0) goto done;
            have += (size_t)n;
        }
        char out[1024];
        int len = snprintf(out, sizeof out,
            "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: %zu\r\n%s\r\n%s",
            strlen(body), close_after ? "Connection: close\r\n" : "", body);
        for (int off = 0; off < len;) {
            int n = (int)sock_write(fd, out + off, (size_t)(len - off));
            if (n <= 0) goto done;
            off += n;
        }
        if (close_after) goto done;
        memmove(buf, buf + need, have - need);
        have -= need;
    }
done:
    sock_close(fd);
}

#ifdef _WIN32
static unsigned __stdcall serve_thread(void *arg) {
    serve_conn((sock_t)(uintptr_t)arg);
    return 0;
}
#else
static void *serve_thread(void *arg) {
    serve_conn((sock_t)(intptr_t)arg);
    return NULL;
}
#endif

int main(int argc, char **argv) {
#ifdef _WIN32
    WSADATA wsa;
    if (WSAStartup(MAKEWORD(2, 2), &wsa) != 0) {
        fprintf(stderr, "WSAStartup failed\n");
        return 1;
    }
#else
    signal(SIGPIPE, SIG_IGN);
#endif
    int one = 1;
    sock_t s = socket(AF_INET, SOCK_STREAM, 0);
    if (s == INVALID_SOCK) { perror("socket"); return 1; }
    setsockopt(s, SOL_SOCKET, SO_REUSEADDR, (const char *)&one, sizeof one);
    struct sockaddr_in a;
    memset(&a, 0, sizeof a);
    a.sin_family = AF_INET;
    a.sin_port = htons((uint16_t)atoi(argc > 1 ? argv[1] : "19888"));
    a.sin_addr.s_addr = htonl(INADDR_LOOPBACK);
    if (bind(s, (struct sockaddr *)&a, sizeof a) || listen(s, 1024)) { perror("local_server"); return 1; }
    for (;;) {
        sock_t fd = accept(s, NULL, NULL);
        if (fd == INVALID_SOCK) continue;
        setsockopt(fd, IPPROTO_TCP, TCP_NODELAY, (const char *)&one, sizeof one);
#ifdef _WIN32
        uintptr_t th = _beginthreadex(NULL, 0, serve_thread, (void *)(uintptr_t)fd, 0, NULL);
        if (!th) sock_close(fd);
        else CloseHandle((HANDLE)th);
#else
        pthread_t t;
        if (pthread_create(&t, NULL, serve_thread, (void *)(intptr_t)fd)) sock_close(fd);
        else pthread_detach(t);
#endif
    }
}

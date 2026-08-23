package com.applylog.auth;

import java.io.IOException;
import java.util.List;

import com.applylog.global.error.RestAuthenticationEntryPoint;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final String BEARER_PREFIX = "Bearer ";

    private final JwtTokenProvider jwtTokenProvider;
    private final RestAuthenticationEntryPoint authenticationEntryPoint;
    private final IdleSessionStore idleSessionStore;
    private final RefreshTokenStore refreshTokenStore;
    private final AuthSessionProperties sessionProperties;

    public JwtAuthenticationFilter(
            JwtTokenProvider jwtTokenProvider,
            RestAuthenticationEntryPoint authenticationEntryPoint,
            IdleSessionStore idleSessionStore,
            RefreshTokenStore refreshTokenStore,
            AuthSessionProperties sessionProperties
    ) {
        this.jwtTokenProvider = jwtTokenProvider;
        this.authenticationEntryPoint = authenticationEntryPoint;
        this.idleSessionStore = idleSessionStore;
        this.refreshTokenStore = refreshTokenStore;
        this.sessionProperties = sessionProperties;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String authorization = request.getHeader("Authorization");
        if (authorization == null) {
            filterChain.doFilter(request, response);
            return;
        }

        if (!authorization.startsWith(BEARER_PREFIX)
                || authorization.substring(BEARER_PREFIX.length()).isBlank()) {
            authenticationEntryPoint.commence(request, response, null);
            return;
        }

        try {
            UserPrincipal principal = jwtTokenProvider.parseAccessToken(
                    authorization.substring(BEARER_PREFIX.length())
            );
            UsernamePasswordAuthenticationToken authentication = new UsernamePasswordAuthenticationToken(
                    principal,
                    null,
                    List.of(new SimpleGrantedAuthority("ROLE_" + principal.role().name()))
            );
            boolean backgroundRequest = "true".equalsIgnoreCase(request.getHeader("X-ApplyLog-Background"));
            boolean sessionValid = backgroundRequest
                    ? idleSessionStore.exists(principal.userId())
                    : idleSessionStore.touch(principal.userId(), sessionProperties.idleTimeout());
            if (!sessionValid) {
                refreshTokenStore.delete(principal.userId());
                SecurityContextHolder.clearContext();
                authenticationEntryPoint.commenceSessionExpired(request, response);
                return;
            }
            SecurityContextHolder.getContext().setAuthentication(authentication);
            filterChain.doFilter(request, response);
        } catch (InvalidTokenException exception) {
            SecurityContextHolder.clearContext();
            authenticationEntryPoint.commence(request, response, null);
        }
    }
}

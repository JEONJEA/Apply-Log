package com.applylog.auth;

import java.util.UUID;

import com.applylog.auth.dto.OAuthExchangeRequest;
import com.applylog.auth.dto.RefreshRequest;
import com.applylog.auth.dto.TokenResponse;
import com.applylog.social.SocialAccountRepository;
import com.applylog.user.User;
import com.applylog.user.UserRepository;
import com.applylog.user.UserResponse;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final JwtTokenProvider jwtTokenProvider;
    private final RefreshTokenStore refreshTokenStore;
    private final OAuthAuthorizationCodeService authorizationCodeService;
    private final SocialAccountRepository socialAccountRepository;
    private final TokenHash tokenHash;

    public AuthService(
            UserRepository userRepository,
            JwtTokenProvider jwtTokenProvider,
            RefreshTokenStore refreshTokenStore,
            OAuthAuthorizationCodeService authorizationCodeService,
            SocialAccountRepository socialAccountRepository,
            TokenHash tokenHash
    ) {
        this.userRepository = userRepository;
        this.jwtTokenProvider = jwtTokenProvider;
        this.refreshTokenStore = refreshTokenStore;
        this.authorizationCodeService = authorizationCodeService;
        this.socialAccountRepository = socialAccountRepository;
        this.tokenHash = tokenHash;
    }

    @Transactional(readOnly = true)
    public TokenResponse exchange(OAuthExchangeRequest request) {
        UUID userId = authorizationCodeService.consume(request.code());
        User user = userRepository.findById(userId).orElseThrow(InvalidTokenException::new);
        return issueAndStore(user);
    }

    private TokenResponse issueAndStore(User user) {
        TokenResponse tokens = jwtTokenProvider.issueTokenPair(user);
        refreshTokenStore.save(
                user.getId(),
                tokenHash.hash(tokens.refreshToken()),
                jwtTokenProvider.refreshTokenExpiration()
        );
        return tokens;
    }

    @Transactional(readOnly = true)
    public TokenResponse refresh(RefreshRequest request) {
        UUID userId = jwtTokenProvider.parseRefreshToken(request.refreshToken());
        User user = userRepository.findById(userId).orElseThrow(InvalidTokenException::new);
        TokenResponse tokens = jwtTokenProvider.issueTokenPair(user);

        boolean rotated = refreshTokenStore.rotate(
                userId,
                tokenHash.hash(request.refreshToken()),
                tokenHash.hash(tokens.refreshToken()),
                jwtTokenProvider.refreshTokenExpiration()
        );
        if (!rotated) {
            throw new InvalidTokenException();
        }
        return tokens;
    }

    public void logout(UUID authenticatedUserId, RefreshRequest request) {
        UUID refreshUserId = jwtTokenProvider.parseRefreshToken(request.refreshToken());
        if (!authenticatedUserId.equals(refreshUserId)) {
            throw new InvalidTokenException();
        }
        refreshTokenStore.delete(authenticatedUserId);
    }

    @Transactional(readOnly = true)
    public UserResponse currentUser(UUID userId) {
        return userRepository.findById(userId)
                .map(user -> UserResponse.from(
                        user,
                        socialAccountRepository.findAllByUserIdOrderByProviderAsc(userId)
                ))
                .orElseThrow(InvalidTokenException::new);
    }
}

package com.applylog.auth;

import java.util.Locale;
import java.util.UUID;

import com.applylog.auth.dto.LoginRequest;
import com.applylog.auth.dto.RefreshRequest;
import com.applylog.auth.dto.SignupRequest;
import com.applylog.auth.dto.SignupResponse;
import com.applylog.auth.dto.TokenResponse;
import com.applylog.user.User;
import com.applylog.user.UserRepository;
import com.applylog.user.UserResponse;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;
    private final RefreshTokenStore refreshTokenStore;
    private final TokenHash tokenHash;

    public AuthService(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            JwtTokenProvider jwtTokenProvider,
            RefreshTokenStore refreshTokenStore,
            TokenHash tokenHash
    ) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenProvider = jwtTokenProvider;
        this.refreshTokenStore = refreshTokenStore;
        this.tokenHash = tokenHash;
    }

    @Transactional
    public SignupResponse signup(SignupRequest request) {
        String email = normalizeEmail(request.email());
        if (userRepository.existsByEmail(email)) {
            throw new DuplicateEmailException();
        }

        User user = User.create(email, passwordEncoder.encode(request.password()));
        try {
            return SignupResponse.from(userRepository.saveAndFlush(user));
        } catch (DataIntegrityViolationException exception) {
            throw new DuplicateEmailException();
        }
    }

    @Transactional(readOnly = true)
    public TokenResponse login(LoginRequest request) {
        String email = normalizeEmail(request.email());
        User user = userRepository.findByEmail(email)
                .orElseThrow(InvalidCredentialsException::new);
        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new InvalidCredentialsException();
        }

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
                .map(UserResponse::from)
                .orElseThrow(InvalidTokenException::new);
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}

package com.applylog.social;

import java.time.Clock;
import java.time.Instant;

import com.applylog.user.User;
import com.applylog.user.UserRepository;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SocialAccountProvisioner {

    private final UserRepository userRepository;
    private final SocialAccountRepository socialAccountRepository;
    private final Clock clock;

    public SocialAccountProvisioner(
            UserRepository userRepository,
            SocialAccountRepository socialAccountRepository,
            Clock clock
    ) {
        this.userRepository = userRepository;
        this.socialAccountRepository = socialAccountRepository;
        this.clock = clock;
    }

    @Transactional
    public User findOrCreate(OAuthUserProfile profile) {
        Instant now = clock.instant();
        return socialAccountRepository
                .findByProviderAndProviderUserId(profile.provider(), profile.providerUserId())
                .map(account -> {
                    account.recordLogin(profile, now);
                    return account.getUser();
                })
                .orElseGet(() -> create(profile, now));
    }

    @Transactional(readOnly = true)
    public User findExisting(OAuthUserProfile profile) {
        return socialAccountRepository
                .findByProviderAndProviderUserId(profile.provider(), profile.providerUserId())
                .map(SocialAccount::getUser)
                .orElseThrow(InvalidOAuthProfileException::new);
    }

    private User create(OAuthUserProfile profile, Instant now) {
        User user = userRepository.save(User.createSocial(
                profile.email(),
                profile.displayName(),
                profile.profileImageUrl()
        ));
        socialAccountRepository.saveAndFlush(SocialAccount.create(user, profile, now));
        return user;
    }
}

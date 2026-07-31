package com.applylog.social;

import com.applylog.user.User;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;

@Service
public class SocialLoginService {

    private final SocialAccountProvisioner provisioner;

    public SocialLoginService(SocialAccountProvisioner provisioner) {
        this.provisioner = provisioner;
    }

    public User login(OAuthUserProfile profile) {
        try {
            return provisioner.findOrCreate(profile);
        } catch (DataIntegrityViolationException exception) {
            // The unique constraint serializes simultaneous first logins. The losing
            // transaction is rolled back, then reads the account committed by the winner.
            return provisioner.findExisting(profile);
        }
    }
}

package com.applylog.trash;

import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

import com.applylog.application.Application;
import com.applylog.application.ApplicationAsset;
import com.applylog.application.ApplicationDocument;
import com.applylog.application.ApplicationRepository;
import com.applylog.company.Company;
import com.applylog.company.CompanyRepository;
import com.applylog.coverletter.CoverLetterAnswer;
import com.applylog.coverletter.CoverLetterQuestion;
import com.applylog.global.error.InvalidRequestException;
import com.applylog.global.error.ResourceConflictException;
import com.applylog.global.error.ResourceNotFoundException;
import com.applylog.jobposting.JobPosting;
import com.applylog.jobpostingattachment.JobPostingAttachment;
import com.applylog.recruitment.RecruitmentStage;
import com.applylog.storage.FileStorage;
import com.applylog.submissionfile.SubmissionFile;
import com.applylog.trash.dto.CompanyDeletionPreviewResponse;
import com.applylog.trash.dto.CompanyRestoreResponse;
import com.applylog.trash.dto.CompanyTrashResponse;
import com.applylog.trash.dto.TrashCompanyResponse;
import com.applylog.user.User;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TrashService {
    private static final List<String> TABLES = List.of("companies", "job_postings", "applications",
            "recruitment_stages", "cover_letter_questions", "cover_letter_answers",
            "submission_files", "job_posting_attachments", "application_documents", "application_assets");

    private final CompanyRepository companyRepository;
    private final ApplicationRepository applicationRepository;
    private final TrashDeletionGroupRepository groupRepository;
    private final EntityManager entityManager;
    private final FileStorage fileStorage;
    private final TrashProperties properties;
    private final Clock clock;

    public TrashService(CompanyRepository companyRepository, ApplicationRepository applicationRepository,
                        TrashDeletionGroupRepository groupRepository,
                        EntityManager entityManager, FileStorage fileStorage,
                        TrashProperties properties, Clock clock) {
        this.companyRepository = companyRepository;
        this.applicationRepository = applicationRepository;
        this.groupRepository = groupRepository;
        this.entityManager = entityManager;
        this.fileStorage = fileStorage;
        this.properties = properties;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public CompanyDeletionPreviewResponse preview(UUID userId, UUID companyId) {
        Company company = findCompany(userId, companyId);
        TrashBundle bundle = loadBundle(userId, companyId, false);
        Instant purgeAt = clock.instant().plus(properties.retentionDays(), ChronoUnit.DAYS);
        return CompanyDeletionPreviewResponse.of(companyId, company.getName(), bundle.counts(), properties.retentionDays(), purgeAt);
    }

    @Transactional
    public CompanyTrashResponse moveToTrash(UUID userId, UUID companyId, String confirmationName) {
        Company company = companyRepository.findWithLockByIdAndUserId(companyId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("기업을 찾을 수 없습니다."));
        if (confirmationName == null || !company.getName().equals(confirmationName.trim())) {
            throw new InvalidRequestException("기업명이 일치하지 않습니다.", "confirmationName", "저장된 기업명을 정확히 입력해 주세요.");
        }
        return trash(company, userId);
    }

    @Transactional
    public void moveToTrashLegacy(UUID userId, UUID companyId) {
        Company company = companyRepository.findWithLockByIdAndUserId(companyId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("기업을 찾을 수 없습니다."));
        if (!loadBundle(userId, companyId, false).postings().isEmpty()) {
            throw new ResourceConflictException("연결된 채용공고가 있어 기업을 삭제할 수 없습니다. 새 휴지통 이동 API를 사용해 주세요.");
        }
        trash(company, userId);
    }

    @Transactional
    public void moveApplicationToTrash(UUID userId, UUID applicationId) {
        Application application = applicationRepository.findForUpdateByIdAndUserId(applicationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("지원 기록을 찾을 수 없습니다."));
        TrashBundle bundle = loadApplicationBundle(application, true);
        UUID groupId = UUID.randomUUID();
        Instant deletedAt = clock.instant();
        Instant purgeAt = deletedAt.plus(properties.retentionDays(), ChronoUnit.DAYS);
        String rootName = firstNonBlank(application.getPageTitle(), application.getCompanyNameSnapshot(),
                application.getTemporaryTitle(), "제목 없음");
        groupRepository.save(TrashDeletionGroup.createApplication(groupId, application.getUser(), application.getId(),
                rootName, deletedAt, purgeAt, bundle.counts()));
        bundle.all().forEach(item -> item.moveToTrash(groupId, deletedAt, purgeAt));
        entityManager.flush();
    }

    private CompanyTrashResponse trash(Company company, UUID userId) {
        TrashBundle bundle = loadBundle(userId, company.getId(), true);
        UUID groupId = UUID.randomUUID();
        Instant deletedAt = clock.instant();
        Instant purgeAt = deletedAt.plus(properties.retentionDays(), ChronoUnit.DAYS);
        User user = company.getUser();
        groupRepository.save(TrashDeletionGroup.create(groupId, user, company.getId(), company.getName(),
                deletedAt, purgeAt, bundle.counts()));
        bundle.all().forEach(item -> item.moveToTrash(groupId, deletedAt, purgeAt));
        company.moveToTrash(groupId, deletedAt, purgeAt);
        entityManager.flush();
        return new CompanyTrashResponse(groupId, company.getId(), company.getName(), deletedAt, purgeAt, properties.retentionDays());
    }

    @Transactional(readOnly = true)
    public List<TrashCompanyResponse> list(UUID userId) {
        return groupRepository.findAllByUserIdAndStatusOrderByDeletedAtDesc(userId, TrashGroupStatus.TRASHED)
                .stream().map(group -> TrashCompanyResponse.from(group, clock)).toList();
    }

    @Transactional(readOnly = true)
    public TrashCompanyResponse detail(UUID userId, UUID groupId) {
        return TrashCompanyResponse.from(findOwnedGroup(userId, groupId), clock);
    }

    @Transactional
    public CompanyRestoreResponse restore(UUID userId, UUID groupId) {
        TrashDeletionGroup group = groupRepository.findWithLockByIdAndUserId(groupId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("휴지통 항목을 찾을 수 없습니다."));
        if (group.getStatus() != TrashGroupStatus.TRASHED) {
            throw new ResourceConflictException("복구할 수 없는 휴지통 항목입니다.");
        }
        if (!clock.instant().isBefore(group.getPurgeAt())) {
            throw new ResourceConflictException("복구 가능 기간이 지났습니다.");
        }
        TrashCounts actual = countsByGroup(groupId);
        TrashCounts expected = new TrashCounts(group.getJobPostingCount(), group.getApplicationCount(),
                group.getRecruitmentStageCount(), group.getCoverLetterQuestionCount(),
                group.getCoverLetterAnswerCount(), group.getSubmissionFileCount(),
                group.getJobPostingAttachmentCount(), group.getApplicationDocumentCount(), group.getApplicationAssetCount());
        long rootCount = group.getRootType() == TrashRootType.COMPANY
                ? countByGroup("companies", groupId) : countByGroup("applications", groupId);
        if (!actual.equals(expected) || rootCount != 1) {
            throw new ResourceConflictException("삭제 그룹 데이터가 손상되어 복구할 수 없습니다.");
        }
        storageKeys(groupId).forEach(key -> {
            try { fileStorage.load(key); }
            catch (RuntimeException exception) {
                throw new ResourceConflictException("보관 파일이 누락되어 복구할 수 없습니다: " + key);
            }
        });
        for (String table : TABLES) restoreTable(table, groupId);
        group.markRestored();
        return new CompanyRestoreResponse(groupId, group.getRootId(), group.getRootName(), "삭제한 항목과 관련 데이터가 복구되었습니다.");
    }

    private TrashDeletionGroup findOwnedGroup(UUID userId, UUID groupId) {
        TrashDeletionGroup group = groupRepository.findByIdAndUserId(groupId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("휴지통 항목을 찾을 수 없습니다."));
        if (group.getStatus() != TrashGroupStatus.TRASHED) {
            throw new ResourceNotFoundException("휴지통 항목을 찾을 수 없습니다.");
        }
        return group;
    }

    private Company findCompany(UUID userId, UUID companyId) {
        return companyRepository.findByIdAndUserId(companyId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("기업을 찾을 수 없습니다."));
    }

    private TrashBundle loadBundle(UUID userId, UUID companyId, boolean lock) {
        List<JobPosting> postings = query(JobPosting.class,
                "select j from JobPosting j where j.user.id=:userId and j.company.id=:companyId", userId, companyId, lock);
        List<Application> applications = postings.isEmpty() ? List.of() : entityManager.createQuery(
                "select a from Application a where a.user.id=:userId and a.jobPosting in :postings", Application.class)
                .setParameter("userId", userId).setParameter("postings", postings)
                .setLockMode(lock ? LockModeType.PESSIMISTIC_WRITE : LockModeType.NONE).getResultList();
        List<RecruitmentStage> stages = children(RecruitmentStage.class, "application", applications, lock);
        List<CoverLetterQuestion> questions = children(CoverLetterQuestion.class, "application", applications, lock);
        List<CoverLetterAnswer> answers = questions.isEmpty() ? List.of() : entityManager.createQuery(
                "select a from CoverLetterAnswer a where a.question in :parents", CoverLetterAnswer.class)
                .setParameter("parents", questions).setLockMode(lock ? LockModeType.PESSIMISTIC_WRITE : LockModeType.NONE).getResultList();
        List<SubmissionFile> files = children(SubmissionFile.class, "application", applications, lock);
        List<JobPostingAttachment> attachments = children(JobPostingAttachment.class, "jobPosting", postings, lock);
        List<ApplicationDocument> documents = children(ApplicationDocument.class, "application", applications, lock);
        List<ApplicationAsset> assets = children(ApplicationAsset.class, "application", applications, lock);
        return new TrashBundle(postings, applications, stages, questions, answers, files, attachments, documents, assets);
    }

    private TrashBundle loadApplicationBundle(Application application, boolean lock) {
        List<Application> applications = List.of(application);
        List<RecruitmentStage> stages = children(RecruitmentStage.class, "application", applications, lock);
        List<CoverLetterQuestion> questions = children(CoverLetterQuestion.class, "application", applications, lock);
        List<CoverLetterAnswer> answers = questions.isEmpty() ? List.of() : entityManager.createQuery(
                "select a from CoverLetterAnswer a where a.question in :parents", CoverLetterAnswer.class)
                .setParameter("parents", questions).setLockMode(lock ? LockModeType.PESSIMISTIC_WRITE : LockModeType.NONE).getResultList();
        List<SubmissionFile> files = children(SubmissionFile.class, "application", applications, lock);
        List<ApplicationDocument> documents = children(ApplicationDocument.class, "application", applications, lock);
        List<ApplicationAsset> assets = children(ApplicationAsset.class, "application", applications, lock);
        return new TrashBundle(List.of(), applications, stages, questions, answers, files, List.of(), documents, assets);
    }

    private <T> List<T> query(Class<T> type, String jpql, UUID userId, UUID companyId, boolean lock) {
        return entityManager.createQuery(jpql, type).setParameter("userId", userId).setParameter("companyId", companyId)
                .setLockMode(lock ? LockModeType.PESSIMISTIC_WRITE : LockModeType.NONE).getResultList();
    }

    private <T, P> List<T> children(Class<T> type, String parentField, List<P> parents, boolean lock) {
        if (parents.isEmpty()) return List.of();
        return entityManager.createQuery("select x from " + type.getSimpleName() + " x where x." + parentField + " in :parents", type)
                .setParameter("parents", parents).setLockMode(lock ? LockModeType.PESSIMISTIC_WRITE : LockModeType.NONE).getResultList();
    }

    private TrashCounts countsByGroup(UUID groupId) {
        return new TrashCounts(countByGroup("job_postings", groupId), countByGroup("applications", groupId),
                countByGroup("recruitment_stages", groupId), countByGroup("cover_letter_questions", groupId),
                countByGroup("cover_letter_answers", groupId), countByGroup("submission_files", groupId),
                countByGroup("job_posting_attachments", groupId), countByGroup("application_documents", groupId),
                countByGroup("application_assets", groupId));
    }

    private long countByGroup(String table, UUID groupId) {
        return ((Number) entityManager.createNativeQuery("select count(*) from " + table + " where deletion_group_id = :id")
                .setParameter("id", groupId).getSingleResult()).longValue();
    }

    @SuppressWarnings("unchecked")
    List<String> storageKeys(UUID groupId) {
        List<String> keys = entityManager.createNativeQuery("select storage_key from submission_files where deletion_group_id = :id")
                .setParameter("id", groupId).getResultList();
        keys.addAll(entityManager.createNativeQuery("select storage_key from job_posting_attachments where deletion_group_id = :id")
                .setParameter("id", groupId).getResultList());
        keys.addAll(entityManager.createNativeQuery("select storage_key from application_assets where deletion_group_id = :id")
                .setParameter("id", groupId).getResultList());
        return keys;
    }

    private void restoreTable(String table, UUID groupId) {
        entityManager.createNativeQuery("update " + table + " set deleted_at=null, deletion_group_id=null, purge_at=null where deletion_group_id=:id")
                .setParameter("id", groupId).executeUpdate();
    }

    private record TrashBundle(List<JobPosting> postings, List<Application> applications,
            List<RecruitmentStage> stages, List<CoverLetterQuestion> questions,
            List<CoverLetterAnswer> answers, List<SubmissionFile> files,
            List<JobPostingAttachment> attachments, List<ApplicationDocument> documents,
            List<ApplicationAsset> assets) {
        TrashCounts counts() { return new TrashCounts(postings.size(), applications.size(), stages.size(), questions.size(),
                answers.size(), files.size(), attachments.size(), documents.size(), assets.size()); }
        List<TrashableEntity> all() {
            java.util.ArrayList<TrashableEntity> all = new java.util.ArrayList<>();
            all.addAll(postings); all.addAll(applications); all.addAll(stages); all.addAll(questions);
            all.addAll(answers); all.addAll(files); all.addAll(attachments); all.addAll(documents); all.addAll(assets); return all;
        }
    }

    private String firstNonBlank(String... values) {
        for (String value : values) if (value != null && !value.isBlank()) return value.trim();
        return "제목 없음";
    }
}

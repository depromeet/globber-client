import { BackHeader } from "@/components/common/BackHeader";
import { WithdrawalAction } from "@/components/profile/WithdrawalAction";

export default function WithdrawalPage() {
  return (
    <main className="flex items-center justify-center min-h-dvh w-full bg-surface-secondary">
      <div className="bg-surface-secondary relative w-full max-w-lg h-dvh flex flex-col">
        <div className="max-w-lg mx-auto w-full">
          <BackHeader title="회원 탈퇴" fallbackHref="/profile" />
        </div>

        {/* 메인 콘텐츠 - 스크롤 가능 */}
        <div className="flex-1 overflow-y-auto flex flex-col">
          <div className="px-4 py-5 flex flex-col gap-6">
            {/* 탈퇴 안내 */}
            <section>
              <h2 className="text-lg font-bold text-text-primary mb-4">회원 탈퇴 안내</h2>
              <p className="text-sm text-text-secondary leading-relaxed">
                회원 탈퇴를 원하실 경우, 앱 내 [회원 탈퇴하기] 버튼을 통해 즉시 탈퇴하실 수 있습니다.
              </p>
              <p className="text-sm text-text-secondary leading-relaxed mt-4">탈퇴 시 다음과 같은 사항이 처리됩니다.</p>
              <ul className="text-sm text-text-secondary leading-relaxed mt-3 list-disc list-inside space-y-2">
                <li>글로버에 저장된 모든 여행 기록, 사진, 리액션, 북마크가 즉시 삭제됩니다.</li>
                <li>프로필 사진은 삭제되고, 닉네임과 계정 정보는 알아볼 수 없게 처리됩니다.</li>
                <li>서버 백업에 남아 있는 데이터는 최대 14일 뒤 자동으로 삭제됩니다.</li>
              </ul>
            </section>

            {/* 추가 안내 */}
            <section>
              <h2 className="text-lg font-bold text-text-primary mb-4">유의사항</h2>
              <ul className="text-sm text-text-secondary leading-relaxed space-y-3 list-disc list-inside">
                <li>탈퇴 후 같은 카카오 계정으로 재가입할 수 있어요.</li>
                <li>탈퇴 전에 남긴 여행 기록, 사진, 리액션, 북마크는 모두 삭제되며 복구할 수 없어요.</li>
              </ul>
            </section>
          </div>
        </div>

        <WithdrawalAction />
      </div>
    </main>
  );
}

import { BackHeader } from "@/components/common/BackHeader";

export default function TermsPage() {
  return (
    <main className="flex items-center justify-center min-h-dvh w-full bg-surface-secondary">
      <div className="bg-surface-secondary relative w-full max-w-lg h-dvh flex flex-col">
        <div className="max-w-lg mx-auto w-full">
          <BackHeader title="약관 및 정책" />
        </div>

        {/* 메인 콘텐츠 - 스크롤 가능 */}
        <div className="flex-1 overflow-y-auto flex flex-col">
          <div className="px-4 py-5 flex flex-col gap-6">
            {/* 서비스 개요 */}
            <section>
              <h2 className="text-lg font-bold text-text-primary mb-2">서비스 개요</h2>
              <p className="text-sm text-text-secondary leading-relaxed">
                글로버는 사용자의 여행 기록을 시각적으로 저장하고 공유할 수 있는 서비스를 제공합니다.
              </p>
              <p className="text-sm text-text-secondary leading-relaxed mt-3">
                Depromeet 동아리 프로젝트로 제작되어, 개인의 여정을 한눈에 돌아보고 친구들과 경험을 나누는 것을 목표로
                합니다.
              </p>
            </section>

            {/* 계정 및 로그인 */}
            <section>
              <h2 className="text-lg font-bold text-text-primary mb-2">회원가입 및 로그인</h2>
              <p className="text-sm text-text-secondary leading-relaxed">
                글로버(Globber)는 카카오 계정으로 회원가입과 로그인을 합니다.
              </p>
              <p className="text-sm text-text-secondary leading-relaxed mt-3">
                로그인할 때 카카오로부터 회원번호와 닉네임(프로필 이름)을 제공받습니다. 회원번호는 계정을 구분하는
                식별자로, 닉네임은 서비스에 표시할 이름으로 저장합니다. 닉네임이 없으면 &apos;글로버&apos;로 저장하고,
                서비스에서 닉네임을 바꾸면 바뀐 값으로 저장합니다.
              </p>
              <p className="text-sm text-text-secondary leading-relaxed mt-3">
                카카오 계정의 프로필 사진은 저장하지 않으며, 이메일 주소는 계정 식별이나 연락에 사용하지 않습니다.
                제공받은 정보는 광고·홍보 목적으로 사용하지 않습니다.
              </p>
            </section>

            {/* 데이터 수집 및 이용 */}
            <section>
              <h2 className="text-lg font-bold text-text-primary mb-2">정보 수집 및 이용 목적</h2>
              <p className="text-sm text-text-secondary leading-relaxed">
                글로버(Globber)는 서비스 이용에 필요한 최소한의 정보만 수집합니다.
              </p>
              <ul className="text-sm text-text-secondary leading-relaxed mt-3 list-disc list-inside space-y-2">
                <li>카카오 회원번호: 계정 식별과 로그인</li>
                <li>닉네임: 지구본과 기록 화면에 이름 표시</li>
                <li>직접 올린 프로필 사진과 여행 기록(사진·글·날짜·장소): 서비스 제공</li>
                <li>
                  서비스 이용 기록(방문한 화면의 주소, 누른 버튼, 글 길이·검색 횟수 같은 사용 통계, 기기·브라우저 종류,
                  대략적인 지역): Google Analytics로 수집해 서비스 개선에 활용
                </li>
                <li>
                  오류·성능 정보(오류 내용, 일부 요청의 주소와 응답 시간, 기기·브라우저 정보, IP 주소, 오류 직전의 화면
                  기록): Sentry로 수집해 오류 해결과 성능 개선에 활용. 화면 기록에서 입력한 글자와 사진은 가려집니다.
                </li>
              </ul>
              <p className="text-sm text-text-secondary leading-relaxed mt-3">
                수집한 정보는 판매하거나 광고 목적으로 제3자에게 제공하지 않습니다. 다만 서비스 운영을 위해 사진은
                AWS에, 서비스 이용 기록은 Google에, 오류·성능 정보는 Sentry에 저장합니다.
              </p>
            </section>

            {/* 데이터 보관 및 삭제 */}
            <section>
              <h2 className="text-lg font-bold text-text-primary mb-2">데이터 보관 및 삭제</h2>
              <p className="text-sm text-text-secondary leading-relaxed">
                회원 정보(카카오 회원번호로 만든 식별자, 닉네임)는 글로버 서버에 보관하고, 사용자가 올린 사진은
                저장소(AWS S3)에 보관합니다.
              </p>
              <p className="text-sm text-text-secondary leading-relaxed mt-3">
                회원 탈퇴 시 계정 식별자와 닉네임은 알아볼 수 없는 값으로 바꾸고, 여행 기록(사진·글·날짜·장소), 리액션,
                북마크, 프로필 사진 등 사용자가 만든 데이터는 즉시 삭제합니다.
              </p>
              <p className="text-sm text-text-secondary leading-relaxed mt-3">
                삭제한 데이터는 복구할 수 없습니다. 서버 백업에 남아 있는 데이터는 최대 14일 동안 보관한 뒤 자동으로
                삭제됩니다.
              </p>
            </section>

            {/* 콘텐츠 및 권리 */}
            <section>
              <h2 className="text-lg font-bold text-text-primary mb-2">콘텐츠 및 저작권</h2>
              <p className="text-sm text-text-secondary leading-relaxed">
                사용자가 등록한 여행 기록, 사진, 텍스트 등의 콘텐츠에 대한 저작권은 사용자 본인에게 있습니다.
              </p>
              <p className="text-sm text-text-secondary leading-relaxed mt-3">
                글로버(Globber)는 서비스 품질 향상 및 비상업적 AI 인사이트 제공을 위해 콘텐츠를 내부적으로 분석·활용할
                수 있습니다.
              </p>
              <p className="text-sm text-text-secondary leading-relaxed mt-3">
                사용자가 업로드한 콘텐츠의 정확성이나 저작권 분쟁에 대해서는 글로버가 책임을 지지 않습니다.
              </p>
            </section>

            {/* 보안 */}
            <section>
              <h2 className="text-lg font-bold text-text-primary mb-2">데이터 관리 및 보안</h2>
              <p className="text-sm text-text-secondary leading-relaxed">
                모든 사용자 데이터는 보안이 적용된 서버 환경에서 관리됩니다.
              </p>
              <p className="text-sm text-text-secondary leading-relaxed mt-3">
                글로버(Globber)는 비정상적인 접근, 계정 도용, 외부 API 오류 등으로 인한 데이터 손실에 대해 책임을 지지
                않습니다.
              </p>
              <p className="text-sm text-text-secondary leading-relaxed mt-3">
                회원 탈퇴 등 사용자의 요청이 있으면 &apos;데이터 보관 및 삭제&apos;에 적은 방법과 기간에 따라 데이터를
                삭제합니다.
              </p>
            </section>

            {/* 서비스 변경 */}
            <section>
              <h2 className="text-lg font-bold text-text-primary mb-2">서비스 변경 및 종료</h2>
              <p className="text-sm text-text-secondary leading-relaxed">
                글로버(Globber)는 서비스 개선 및 업데이트를 위해 일부 기능을 사전 고지 없이 수정하거나 종료할 수
                있습니다.
              </p>
              <p className="text-sm text-text-secondary leading-relaxed mt-3">
                서비스 중단 시 사용자는 본인의 데이터 백업 또는 보존에 대한 권리를 가집니다.
              </p>
            </section>

            {/* 책임 제한 */}
            <section>
              <h2 className="text-lg font-bold text-text-primary mb-2">책임의 한계</h2>
              <p className="text-sm text-text-secondary leading-relaxed">
                글로버(Globber)는 Depromeet에서 시작된 프로젝트로, 외부 지도 API, 카카오 로그인 시스템, 네트워크 장애 등
                제3자 시스템 문제로 발생한 손해에 대해 책임을 지지 않습니다.
              </p>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}

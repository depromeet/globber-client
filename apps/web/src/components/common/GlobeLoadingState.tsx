// 공유 지구본 로딩도 온보딩 로딩과 같은 화면으로 보이도록 GlobeLoading의 배경·지구본 마크업을 그대로 옮겨 옴 (GLB-204)
// 실제 응답을 기다리는 동안이라 진행률 타이머는 두지 않음
export const GlobeLoadingState = () => (
  <div
    role="status"
    aria-live="polite"
    className="w-full h-dvh relative overflow-hidden bg-linear-to-b from-[#001d39] to-[#0d0c14]"
  >
    <div className="absolute inset-0 flex items-center justify-center">
      <div className="relative w-full max-w-lg aspect-square">
        <div
          className="absolute inset-0 rounded-full"
          style={{
            background: `radial-gradient(circle at center 81%, var(--color-surface-primary) 0%, #032f59 100%),
                        radial-gradient(circle at center, rgba(255,255,255,0.1) 0%, transparent 15.8%, transparent 83.6%, rgba(255,255,255,0.1) 100%)`,
          }}
        >
          <div className="relative w-full h-full rounded-full overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/globe.webp" alt="" className="w-full h-full object-contain" />
          </div>
        </div>
      </div>
    </div>

    <div className="absolute inset-0 flex items-center justify-center z-10">
      {/* 온보딩 제목보다 글자가 많아 좁은 화면에서 넘치지 않도록 nowrap 대신 단어 단위 줄바꿈을 씀 */}
      <p className="text-white text-[32px] font-bold leading-[42px] text-center px-4 break-keep">
        지구본을 불러오고 있어요
      </p>
    </div>
  </div>
);

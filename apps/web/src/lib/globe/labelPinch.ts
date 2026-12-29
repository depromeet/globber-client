/**
 * 라벨 위에서 시작한 핀치도 지구본을 확대·축소하게 라벨의 터치를 캔버스로 넘깁니다. (GLB-420)
 * OrbitControls는 캔버스의 포인터 이벤트만 받으므로, 손가락 하나라도 라벨에 닿으면 핀치를 인식하지 못합니다.
 * 손가락이 하나일 때는 라벨 탭이 동작하도록 넘기지 않습니다.
 * @param container - 캔버스와 라벨을 함께 감싸는 지구본 컨테이너
 * @returns 리스너 해제 함수
 */
export const attachLabelPinch = (container: HTMLElement) => {
  // 라벨에서 시작해 아직 넘기지 않은 터치는 마지막 이벤트를, 캔버스가 이미 받는 터치는 null을 담는다
  const touches = new Map<number, PointerEvent | null>();

  const handlePointerDown = (event: PointerEvent) => {
    const canvas = container.querySelector("canvas");
    // 아래에서 캔버스로 다시 보낸 이벤트도 이 리스너를 지나므로 이미 등록된 터치는 건너뛴다
    if (!canvas || event.pointerType !== "touch" || touches.has(event.pointerId)) return;

    touches.set(event.pointerId, event.target === canvas ? null : event);
    if (touches.size < 2) return;

    touches.forEach((labelEvent, pointerId) => {
      if (!labelEvent) return;
      touches.set(pointerId, null);
      canvas.setPointerCapture(pointerId);
      canvas.dispatchEvent(new PointerEvent("pointerdown", labelEvent));
    });
  };

  const handlePointerMove = (event: PointerEvent) => {
    if (touches.get(event.pointerId)) touches.set(event.pointerId, event);
  };

  const handlePointerEnd = (event: PointerEvent) => {
    touches.delete(event.pointerId);
  };

  // 터치 중 클러스터가 풀려 라벨이 DOM에서 사라져도 종료를 놓치지 않게 이동·종료는 window에서 받는다
  container.addEventListener("pointerdown", handlePointerDown, true);
  window.addEventListener("pointermove", handlePointerMove, true);
  window.addEventListener("pointerup", handlePointerEnd, true);
  window.addEventListener("pointercancel", handlePointerEnd, true);

  return () => {
    container.removeEventListener("pointerdown", handlePointerDown, true);
    window.removeEventListener("pointermove", handlePointerMove, true);
    window.removeEventListener("pointerup", handlePointerEnd, true);
    window.removeEventListener("pointercancel", handlePointerEnd, true);
  };
};

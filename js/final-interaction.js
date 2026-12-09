import { isOkGesture } from "./hand-gesture-utils.js";

const cameraVideo = document.getElementById("final-hand-camera");
const coverCanvas = document.getElementById("final-white-cover");
const indicatorCanvas = document.getElementById("final-hand-indicator");
const textMask = document.getElementById("final-text-mask");
const textMaskBase = document.getElementById("final-text-mask-base");
const textMaskErasure = document.getElementById("final-text-mask-erasure");
const textLayer = document.querySelector(".next-stage");
const finalMessage = document.getElementById("final-message");
const finalBlackout = document.getElementById("final-blackout");
const finalReplayHint = document.getElementById("final-replay-hint");

if (
    !(cameraVideo instanceof HTMLVideoElement) ||
    !(coverCanvas instanceof HTMLCanvasElement) ||
    !(indicatorCanvas instanceof HTMLCanvasElement) ||
    !(textMask instanceof SVGMaskElement) ||
    !(textMaskBase instanceof SVGRectElement) ||
    !(textMaskErasure instanceof SVGPathElement) ||
    !(textLayer instanceof HTMLElement) ||
    !(finalMessage instanceof HTMLParagraphElement) ||
    !(finalBlackout instanceof HTMLDivElement) ||
    !(finalReplayHint instanceof HTMLParagraphElement)
) {
    throw new Error("最終階段相機、遮罩、手部指示器或文字元素不存在。");
}

const coverContext = coverCanvas.getContext("2d");
const indicatorContext = indicatorCanvas.getContext("2d");
const progressCanvas = document.createElement("canvas");
const progressContext = progressCanvas.getContext("2d", { willReadFrequently: true });

if (!coverContext || !indicatorContext || !progressContext) {
    throw new Error("無法建立相機遮罩畫布。");
}

const visionCdn = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0";
const modelUrl =
    "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const progressSampleWidth = 160;
const progressCheckIntervalMs = 250;
const revealThreshold = 0.4;
const blackoutFadeDurationMs = 2000;
const okGestureHoldMs = 1500;
let cameraStream = null;
let handLandmarker = null;
let animationFrameId = 0;
let lastVideoTime = -1;
let lastProgressCheckAt = 0;
let okGestureStartedAt = null;
let brushPosition = null;
let textMaskPathData = "";
let viewportWidth = 0;
let viewportHeight = 0;
let brushRadius = 0;
let revealed = false;
let replayGestureActive = false;
let stopped = false;
let pointerDrawing = false;

function updateBrushRadius() {
    const rootFontSize = parseFloat(
        getComputedStyle(document.documentElement).fontSize
    ) || 16;
    brushRadius = Math.max(
        28,
        Math.min(viewportWidth, viewportHeight) * 0.055,
        rootFontSize * 1.75
    );
}

function resizeCover() {
    const pixelRatio = window.devicePixelRatio || 1;
    viewportWidth = window.innerWidth;
    viewportHeight = window.innerHeight;
    const textLayerBounds = textLayer.getBoundingClientRect();
    updateBrushRadius();
    textMask.setAttribute("x", "0");
    textMask.setAttribute("y", "0");
    textMask.setAttribute("width", `${textLayerBounds.width}`);
    textMask.setAttribute("height", `${textLayerBounds.height}`);
    textMaskBase.setAttribute("x", "0");
    textMaskBase.setAttribute("y", "0");
    textMaskBase.setAttribute("width", `${textLayerBounds.width}`);
    textMaskBase.setAttribute("height", `${textLayerBounds.height}`);
    textMaskErasure.setAttribute("stroke-width", `${brushRadius * 2}`);
    textMaskErasure.setAttribute("d", "");
    textMaskPathData = "";
    coverCanvas.width = Math.round(viewportWidth * pixelRatio);
    coverCanvas.height = Math.round(viewportHeight * pixelRatio);
    indicatorCanvas.width = Math.round(viewportWidth * pixelRatio);
    indicatorCanvas.height = Math.round(viewportHeight * pixelRatio);
    coverContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    indicatorContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    coverContext.globalCompositeOperation = "source-over";
    indicatorContext.clearRect(0, 0, viewportWidth, viewportHeight);

    if (revealed) {
        coverContext.clearRect(0, 0, viewportWidth, viewportHeight);
    } else {
        coverContext.fillStyle = "#fff";
        coverContext.fillRect(0, 0, viewportWidth, viewportHeight);
    }

    progressCanvas.width = progressSampleWidth;
    progressCanvas.height = Math.max(
        1,
        Math.round(progressSampleWidth * viewportHeight / viewportWidth)
    );
    brushPosition = null;
    lastProgressCheckAt = 0;
}

function mapHandPointToViewport(point) {
    const scale = Math.max(
        viewportWidth / cameraVideo.videoWidth,
        viewportHeight / cameraVideo.videoHeight
    );
    const renderedWidth = cameraVideo.videoWidth * scale;
    const renderedHeight = cameraVideo.videoHeight * scale;

    return {
        x: (viewportWidth - renderedWidth) / 2 + (1 - point.x) * renderedWidth,
        y: (viewportHeight - renderedHeight) / 2 + point.y * renderedHeight
    };
}

function eraseStamp(x, y) {
    coverContext.globalCompositeOperation = "destination-out";
    coverContext.fillStyle = "#000";
    coverContext.beginPath();
    coverContext.arc(x, y, brushRadius, 0, Math.PI * 2);
    coverContext.fill();
    coverContext.globalCompositeOperation = "source-over";
}

function getTextMaskPoint(point) {
    const bounds = textLayer.getBoundingClientRect();
    return {
        x: point.x - bounds.left,
        y: point.y - bounds.top
    };
}

function eraseAlongPath(point) {
    const textMaskPoint = getTextMaskPoint(point);
    if (!brushPosition) {
        eraseStamp(point.x, point.y);
        textMaskPathData +=
            ` M ${textMaskPoint.x} ${textMaskPoint.y} L ${textMaskPoint.x} ${textMaskPoint.y}`;
        textMaskErasure.setAttribute("d", textMaskPathData);
        brushPosition = point;
        return;
    }

    const distance = Math.hypot(
        point.x - brushPosition.x,
        point.y - brushPosition.y
    );
    const stampSpacing = Math.max(2, brushRadius * 0.4);
    const stampCount = Math.ceil(distance / stampSpacing);

    for (let index = 1; index <= stampCount; index += 1) {
        const progress = index / stampCount;
        eraseStamp(
            brushPosition.x + (point.x - brushPosition.x) * progress,
            brushPosition.y + (point.y - brushPosition.y) * progress
        );
    }
    const previousMaskPoint = getTextMaskPoint(brushPosition);
    textMaskPathData +=
        ` M ${previousMaskPoint.x} ${previousMaskPoint.y} L ${textMaskPoint.x} ${textMaskPoint.y}`;
    textMaskErasure.setAttribute("d", textMaskPathData);
    brushPosition = point;
}

function drawHandIndicator(point) {
    indicatorContext.clearRect(0, 0, viewportWidth, viewportHeight);
    indicatorContext.beginPath();
    indicatorContext.arc(point.x, point.y, brushRadius, 0, Math.PI * 2);
    indicatorContext.fillStyle = "rgba(0, 0, 0, 0.12)";
    indicatorContext.fill();
    indicatorContext.lineWidth = Math.max(2, brushRadius * 0.12);
    indicatorContext.strokeStyle = "rgba(0, 0, 0, 0.55)";
    indicatorContext.stroke();
}

function clearHandIndicator() {
    indicatorContext.clearRect(0, 0, viewportWidth, viewportHeight);
}

function handlePointerErase(event) {
    if (revealed || stopped) {
        return;
    }

    if (event.pointerType !== "mouse" && !pointerDrawing) {
        return;
    }

    if (event.pointerType === "mouse" && event.buttons === 0) {
        pointerDrawing = false;
        brushPosition = null;
        return;
    }

    eraseAlongPath({
        x: event.clientX,
        y: event.clientY
    });
    drawHandIndicator({
        x: event.clientX,
        y: event.clientY
    });
}

window.addEventListener("pointerdown", (event) => {
    if (revealed || stopped) {
        return;
    }

    pointerDrawing = true;
    eraseAlongPath({
        x: event.clientX,
        y: event.clientY
    });
    drawHandIndicator({
        x: event.clientX,
        y: event.clientY
    });
});

window.addEventListener("pointermove", handlePointerErase);
window.addEventListener("pointerup", () => {
    pointerDrawing = false;
    brushPosition = null;
    clearHandIndicator();
});
window.addEventListener("pointercancel", () => {
    pointerDrawing = false;
    brushPosition = null;
    clearHandIndicator();
});

function getErasedRatio() {
    progressContext.clearRect(0, 0, progressCanvas.width, progressCanvas.height);
    progressContext.drawImage(
        coverCanvas,
        0,
        0,
        progressCanvas.width,
        progressCanvas.height
    );

    const pixels = progressContext.getImageData(
        0,
        0,
        progressCanvas.width,
        progressCanvas.height
    ).data;
    let erasedPixels = 0;

    for (let alphaIndex = 3; alphaIndex < pixels.length; alphaIndex += 4) {
        if (pixels[alphaIndex] < 128) {
            erasedPixels += 1;
        }
    }
    return erasedPixels / (progressCanvas.width * progressCanvas.height);
}

function stopDetection(closeLandmarker = true) {
    if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = 0;
    }

    if (closeLandmarker && handLandmarker) {
        handLandmarker.close();
        handLandmarker = null;
    }
}

function handleReplayGestureFrame() {
    if (
        cameraVideo.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
        cameraVideo.currentTime !== lastVideoTime
    ) {
        lastVideoTime = cameraVideo.currentTime;

        try {
            const now = performance.now();
            const results = handLandmarker.detectForVideo(cameraVideo, now);
            const landmarks = results.landmarks[0];

            if (landmarks && isOkGesture(landmarks)) {
                if (okGestureStartedAt === null) {
                    okGestureStartedAt = now;
                } else if (now - okGestureStartedAt >= okGestureHoldMs) {
                    replayGestureActive = false;
                    stopCamera();
                    window.location.assign("./index.html");
                    return;
                }
            } else {
                okGestureStartedAt = null;
            }
        } catch (error) {
            console.error("重新遊玩手勢偵測時發生錯誤：", error);
            replayGestureActive = false;
            stopCamera();
            return;
        }
    }

    if (replayGestureActive && !stopped) {
        animationFrameId = requestAnimationFrame(handleReplayGestureFrame);
    }
}

function startReplayGestureDetection() {
    if (stopped || !handLandmarker || replayGestureActive) {
        return;
    }
    replayGestureActive = true;
    okGestureStartedAt = null;
    animationFrameId = requestAnimationFrame(handleReplayGestureFrame);
}

function showBlackout() {
    finalBlackout.hidden = false;
    const fadeDuration = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 0
        : blackoutFadeDurationMs;

    window.requestAnimationFrame(() => {
        finalBlackout.classList.add("is-visible");
        window.setTimeout(startReplayGestureDetection, fadeDuration);
        window.setTimeout(() => {
            finalReplayHint.hidden = false;
        }, fadeDuration + 3000);
    });
}

function revealEntireCamera() {
    revealed = true;
    stopDetection(false);

    const elementsToRemove = [coverCanvas, indicatorCanvas, textLayer];
    let remainingAnimations = elementsToRemove.length;
    const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 0
        : 700;

    elementsToRemove.forEach((element) => {
        const animation = element.animate(
            [{ opacity: 1 }, { opacity: 0 }],
            { duration, easing: "ease-out", fill: "forwards" }
        );
        animation.addEventListener(
            "finish",
            () => {
                remainingAnimations -= 1;
                if (remainingAnimations === 0) {
                    elementsToRemove.forEach((elementToRemove) => {
                        elementToRemove.remove();
                    });
                    window.setTimeout(() => {
                        finalMessage.hidden = false;
                        window.setTimeout(() => {
                            showBlackout();
                        }, 5000);
                    }, 3000);
                }
            },
            { once: true }
        );
    });
}

function stopCamera() {
    if (stopped) {
        return;
    }
    stopped = true;
    stopDetection();

    if (cameraStream) {
        cameraStream.getTracks().forEach((track) => track.stop());
        cameraStream = null;
    }

    cameraVideo.pause();
    cameraVideo.srcObject = null;
}

function handleFrame() {
    if (
        cameraVideo.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
        cameraVideo.currentTime !== lastVideoTime
    ) {
        lastVideoTime = cameraVideo.currentTime;

        try {
            const now = performance.now();
            const results = handLandmarker.detectForVideo(cameraVideo, now);
            const landmarks = results.landmarks[0];

            if (landmarks) {
                const point = mapHandPointToViewport(landmarks[8]);
                eraseAlongPath(point);
                drawHandIndicator(point);
                if (now - lastProgressCheckAt >= progressCheckIntervalMs) {
                    lastProgressCheckAt = now;
                    if (getErasedRatio() >= revealThreshold) {
                        revealEntireCamera();
                        return;
                    }
                }
            } else {
                brushPosition = null;
                clearHandIndicator();
            }
        } catch (error) {
            console.error("最終階段手部追蹤時發生錯誤：", error);
            stopCamera();
            return;
        }
    }

    if (!stopped && !revealed) {
        animationFrameId = requestAnimationFrame(handleFrame);
    }
}

async function startHandTracking() {
    try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            throw new Error("相機功能需要 HTTPS 或 localhost。");
        }

        cameraStream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { facingMode: "user" }
        });
        if (stopped) {
            cameraStream.getTracks().forEach((track) => track.stop());
            cameraStream = null;
            return;
        }

        cameraVideo.srcObject = cameraStream;
        await cameraVideo.play();

        const { FilesetResolver, HandLandmarker } = await import(
            `${visionCdn}/vision_bundle.mjs`
        );
        if (stopped) {
            return;
        }

        const vision = await FilesetResolver.forVisionTasks(`${visionCdn}/wasm`);
        handLandmarker = await HandLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: modelUrl },
            runningMode: "VIDEO",
            numHands: 1,
            minHandDetectionConfidence: 0.6,
            minHandPresenceConfidence: 0.6,
            minTrackingConfidence: 0.6
        });
        if (stopped) {
            handLandmarker.close();
            handLandmarker = null;
            return;
        }

        updateBrushRadius();
        animationFrameId = requestAnimationFrame(handleFrame);
    } catch (error) {
        console.error("無法啟動最終階段手部偵測：", error);
        stopCamera();
    }
}

resizeCover();
window.addEventListener("resize", resizeCover);
window.addEventListener("pagehide", stopCamera, { once: true });
startHandTracking();

import { distance, isOkGesture } from "./hand-gesture-utils.js";

const cameraVideo = document.getElementById("next-hand-camera");
const nextStage = document.querySelector(".next-stage");

if (
    !(cameraVideo instanceof HTMLVideoElement) ||
    !(nextStage instanceof HTMLElement)
) {
    throw new Error("下一階段手部互動所需的頁面元素不存在。");
}

const visionCdn = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0";
const modelUrl =
    "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const downwardSwipeWindowMs = 600;
const minimumDownwardSwipeDistance = 0.12;
const okGestureHoldMs = 1500;
const exitTransitionMs = 520;
const downwardSwipeSamples = [];
let cameraStream = null;
let handLandmarker = null;
let animationFrameId = 0;
let lastVideoTime = -1;
let stopped = false;
let isNavigating = false;
let okGestureStartedAt = null;

function isOpenHand(landmarks) {
    const wrist = landmarks[0];
    const palmScale = distance(wrist, landmarks[9]);
    const fingers = [[4, 3], [8, 6], [12, 10], [16, 14], [20, 18]];

    return palmScale > 0 && fingers.every(([tipIndex, jointIndex]) => {
        const tipDistance = distance(wrist, landmarks[tipIndex]);
        const jointDistance = distance(wrist, landmarks[jointIndex]);
        return tipDistance > jointDistance + palmScale * 0.05;
    });
}

function getPalmCenterY(landmarks) {
    const palmPoints = [0, 5, 9, 13, 17];
    return palmPoints.reduce(
        (centerY, index) => centerY + landmarks[index].y / palmPoints.length,
        0
    );
}

function isFastDownwardSwipe(now, y) {
    downwardSwipeSamples.push({ time: now, y });
    while (
        downwardSwipeSamples.length &&
        now - downwardSwipeSamples[0].time > downwardSwipeWindowMs
    ) {
        downwardSwipeSamples.shift();
    }

    if (downwardSwipeSamples.length < 3) {
        return false;
    }

    return y - downwardSwipeSamples[0].y >= minimumDownwardSwipeDistance;
}

function stopCamera() {
    if (stopped) {
        return;
    }
    stopped = true;

    if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = 0;
    }

    if (handLandmarker) {
        handLandmarker.close();
        handLandmarker = null;
    }

    if (cameraStream) {
        cameraStream.getTracks().forEach((track) => track.stop());
        cameraStream = null;
    }

    cameraVideo.pause();
    cameraVideo.srcObject = null;
}

function navigateToPage(url, useExitTransition = true) {
    if (isNavigating) {
        return;
    }
    isNavigating = true;
    if (useExitTransition) {
        nextStage.classList.add("is-exiting");
    }
    stopCamera();

    const delay = useExitTransition &&
        !window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? exitTransitionMs
        : 0;
    window.setTimeout(() => window.location.assign(url), delay);
}

function returnToMainPage() {
    navigateToPage("./main.html");
}

function advanceToStaticPage() {
    navigateToPage("./final.html", false);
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

            if (landmarks && isOkGesture(landmarks)) {
                downwardSwipeSamples.length = 0;
                if (okGestureStartedAt === null) {
                    okGestureStartedAt = now;
                } else if (now - okGestureStartedAt >= okGestureHoldMs) {
                    advanceToStaticPage();
                    return;
                }
            } else {
                okGestureStartedAt = null;
                if (landmarks && isOpenHand(landmarks)) {
                    if (isFastDownwardSwipe(now, getPalmCenterY(landmarks))) {
                        returnToMainPage();
                        return;
                    }
                } else {
                    downwardSwipeSamples.length = 0;
                }
            }
        } catch (error) {
            console.error("下一階段手部追蹤時發生錯誤：", error);
            stopCamera();
            return;
        }
    }

    animationFrameId = requestAnimationFrame(handleFrame);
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

        animationFrameId = requestAnimationFrame(handleFrame);
    } catch (error) {
        console.error("無法啟動下一階段手部偵測：", error);
        stopCamera();
    }
}

window.addEventListener("pagehide", stopCamera, { once: true });
startHandTracking();

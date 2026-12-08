const cameraVideo = document.getElementById("main-hand-camera");
const backgroundImages = Array.from(document.querySelectorAll(".background-art img"));
const mainPage = document.querySelector(".main-page");

if (
    !(cameraVideo instanceof HTMLVideoElement) ||
    !(mainPage instanceof HTMLElement) ||
    backgroundImages.length !== 5
) {
    throw new Error("主頁手部互動所需的頁面元素不存在。");
}

const visionCdn = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0";
const modelUrl =
    "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const upwardSwipeWindowMs = 600;
const minimumUpwardSwipeDistance = 0.08;
const exitTransitionMs = 520;
const maximumOffsetX = 108;
const maximumOffsetY = 72;
const upwardSwipeSamples = [];
const imageMovementFactors = [
    { x: 0.8, y: 0.65 },
    { x: 1, y: 0.9 },
    { x: 0.9, y: 1 },
    { x: 0.85, y: 0.75 },
    { x: 0.55, y: 0.55 }
];
let cameraStream = null;
let handLandmarker = null;
let animationFrameId = 0;
let lastVideoTime = -1;
let stopped = false;
let isNavigating = false;

function distance(pointA, pointB) {
    return Math.hypot(
        pointA.x - pointB.x,
        pointA.y - pointB.y,
        pointA.z - pointB.z
    );
}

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

function getPalmCenter(landmarks) {
    const palmPoints = [0, 5, 9, 13, 17];
    return palmPoints.reduce(
        (center, index) => ({
            x: center.x + landmarks[index].x / palmPoints.length,
            y: center.y + landmarks[index].y / palmPoints.length
        }),
        { x: 0, y: 0 }
    );
}

function setBackgroundOffset(palmCenter) {
    const horizontalPosition = (0.5 - palmCenter.x) * 2;
    const verticalPosition = (0.5 - palmCenter.y) * 2;
    const horizontalOffset =
        Math.max(-1, Math.min(1, horizontalPosition)) * maximumOffsetX;
    const verticalOffset =
        Math.max(-1, Math.min(1, verticalPosition)) * maximumOffsetY;

    backgroundImages.forEach((image, index) => {
        const factor = imageMovementFactors[index];
        image.style.translate =
            `${horizontalOffset * factor.x}px ${verticalOffset * factor.y}px`;
    });
}

function isFastUpwardSwipe(now, y) {
    upwardSwipeSamples.push({ time: now, y });
    while (
        upwardSwipeSamples.length &&
        now - upwardSwipeSamples[0].time > upwardSwipeWindowMs
    ) {
        upwardSwipeSamples.shift();
    }

    if (upwardSwipeSamples.length < 3) {
        return false;
    }

    return upwardSwipeSamples[0].y - y >= minimumUpwardSwipeDistance;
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

function navigateToNextPage() {
    if (isNavigating) {
        return;
    }
    isNavigating = true;
    mainPage.classList.add("is-exiting");
    stopCamera();

    const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 0
        : exitTransitionMs;
    window.setTimeout(() => window.location.assign("./next.html"), delay);
}

function handleFrame() {
    if (
        cameraVideo.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
        cameraVideo.currentTime !== lastVideoTime
    ) {
        lastVideoTime = cameraVideo.currentTime;

        try {
            const results = handLandmarker.detectForVideo(cameraVideo, performance.now());
            const landmarks = results.landmarks[0];
            if (landmarks && isOpenHand(landmarks)) {
                const palmCenter = getPalmCenter(landmarks);
                setBackgroundOffset(palmCenter);
                if (isFastUpwardSwipe(performance.now(), palmCenter.y)) {
                    navigateToNextPage();
                    return;
                }
            } else {
                upwardSwipeSamples.length = 0;
            }
        } catch (error) {
            console.error("手部追蹤時發生錯誤：", error);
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
        console.error("無法啟動主頁手部偵測：", error);
        stopCamera();
    }
}

window.addEventListener("pagehide", stopCamera, { once: true });
startHandTracking();

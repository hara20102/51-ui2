import { isOkGesture } from "./hand-gesture-utils.js";

const promptStatus = document.getElementById("gesture-status");
const cameraVideo = document.getElementById("gesture-camera");

if (
    !(promptStatus instanceof HTMLElement) ||
    !(cameraVideo instanceof HTMLVideoElement)
) {
    throw new Error("手勢辨識所需的頁面元素不存在。");
}

const visionCdn = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0";
const modelUrl =
    "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const holdDurationMs = 1500;
let gestureAction = "none";

let cameraStream = null;
let handLandmarker = null;
let animationFrameId = 0;
let gestureStartedAt = null;
let cameraStarted = false;

function setStatus(message) {
    if (promptStatus.textContent !== message) {
        promptStatus.textContent = message;
    }
}

function stopCamera() {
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

    cameraVideo.srcObject = null;
    cameraStarted = false;
}

function handleCameraError(error) {
    console.error("無法啟動手勢辨識：", error);

    if (cameraStarted) {
        setStatus("相機持續開啟，但手勢辨識載入失敗，請檢查網路連線。");
        return;
    }

    if (error && error.name === "NotAllowedError") {
        setStatus("相機權限遭拒，請允許此網站使用相機後重新載入。");
    } else if (error && error.name === "NotFoundError") {
        setStatus("找不到可用的相機，請連接相機後重新載入。");
    } else if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setStatus("相機功能需要 HTTPS 或 localhost，請改用安全連線開啟。");
    } else {
        setStatus("手勢辨識啟動失敗，請檢查網路連線或相機後重新載入。");
    }
}

function startDetectionLoop() {
    let lastVideoTime = -1;

    function detectFrame() {
        if (
            cameraVideo.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
            cameraVideo.currentTime !== lastVideoTime
        ) {
            lastVideoTime = cameraVideo.currentTime;

            try {
                const results = handLandmarker.detectForVideo(cameraVideo, performance.now());
                const landmarks = results.landmarks[0];

                if (landmarks && isOkGesture(landmarks)) {
                    if (gestureAction !== "none") {
                        if (gestureStartedAt === null) {
                            gestureStartedAt = performance.now();
                        }

                        // 手勢中斷時會重設計時，避免累計不連續的辨識時間。
                        const elapsed = performance.now() - gestureStartedAt;
                        if (elapsed >= holdDurationMs) {
                            const completedAction = gestureAction;
                            gestureAction = "none";
                            gestureStartedAt = null;

                            if (completedAction === "show-main") {
                                stopCamera();
                                window.location.assign("./main.html");
                                return;
                            } else if (completedAction === "return-index") {
                                stopCamera();
                                window.location.assign("./index.html");
                                return;
                            }
                        } else {
                            const secondsLeft = ((holdDurationMs - elapsed) / 1000).toFixed(1);
                            const destination =
                                gestureAction === "return-index" ? "返回首頁" : "前往主頁";
                            setStatus(`請持續保持 OK 手勢，${secondsLeft} 秒後${destination}`);
                        }
                    } else {
                        setStatus("相機持續開啟，手勢辨識中");
                    }
                } else {
                    gestureStartedAt = null;
                    setStatus(
                        gestureAction !== "none"
                            ? "請比出 OK 手勢並維持 1.5 秒"
                            : "相機已開啟，請將手放入鏡頭"
                    );
                }
            } catch (error) {
                console.error("手勢辨識時發生錯誤：", error);
                if (handLandmarker) {
                    handLandmarker.close();
                    handLandmarker = null;
                }
                animationFrameId = 0;
                setStatus("相機持續開啟，但手勢辨識發生錯誤。");
                return;
            }
        }

        animationFrameId = requestAnimationFrame(detectFrame);
    }

    animationFrameId = requestAnimationFrame(detectFrame);
}

async function initializeGestureRecognition(action) {
    gestureAction = action;

    try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            throw new Error("相機功能需要 HTTPS 或 localhost。");
        }

        setStatus(
            gestureAction !== "none"
                ? "請允許使用相機，正在啟動手勢辨識…"
                : "請允許使用相機，正在啟動手勢辨識…"
        );
        cameraStream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { facingMode: "user" }
        });
        cameraVideo.srcObject = cameraStream;
        await cameraVideo.play();
        cameraStarted = true;

        setStatus("正在載入手勢辨識模型…");
        const { FilesetResolver, HandLandmarker } = await import(
            `${visionCdn}/vision_bundle.mjs`
        );
        const vision = await FilesetResolver.forVisionTasks(`${visionCdn}/wasm`);
        handLandmarker = await HandLandmarker.createFromOptions(vision, {
            baseOptions: { modelAssetPath: modelUrl },
            runningMode: "VIDEO",
            numHands: 1,
            minHandDetectionConfidence: 0.6,
            minHandPresenceConfidence: 0.6,
            minTrackingConfidence: 0.6
        });

        setStatus(
            gestureAction !== "none"
                ? "請比出 OK 手勢並維持 1.5 秒"
                : "相機已開啟，請將手放入鏡頭"
        );
        startDetectionLoop();
    } catch (error) {
        if (!cameraStarted) {
            stopCamera();
        }
        handleCameraError(error);
    }
}

export function startGestureRecognition(action) {
    window.addEventListener("pagehide", stopCamera, { once: true });
    initializeGestureRecognition(action);
}
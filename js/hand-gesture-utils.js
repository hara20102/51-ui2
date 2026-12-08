const okPinchDistanceRatio = 0.35;
const extendedFingerMargin = 0.08;

export function distance(pointA, pointB) {
    return Math.hypot(
        pointA.x - pointB.x,
        pointA.y - pointB.y,
        pointA.z - pointB.z
    );
}

export function isOkGesture(landmarks) {
    const wrist = landmarks[0];
    const handScale = distance(wrist, landmarks[9]);

    if (
        handScale === 0 ||
        distance(landmarks[4], landmarks[8]) > handScale * okPinchDistanceRatio
    ) {
        return false;
    }

    return [[12, 10], [16, 14], [20, 18]].every(([tipIndex, pipIndex]) => {
        const tipDistance = distance(wrist, landmarks[tipIndex]);
        const pipDistance = distance(wrist, landmarks[pipIndex]);
        return tipDistance > pipDistance + handScale * extendedFingerMargin;
    });
}

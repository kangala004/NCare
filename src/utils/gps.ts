export type GpsPermissionState = 'granted' | 'prompt' | 'denied' | 'unsupported';

export interface GpsPosition {
  lat: number;
  lng: number;
}

export async function checkGpsPermission(): Promise<GpsPermissionState> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return 'unsupported';
  }
  if (!navigator.permissions?.query) {
    return 'prompt';
  }
  try {
    const status = await navigator.permissions.query({
      name: 'geolocation' as PermissionName,
    });
    return status.state;
  } catch {
    return 'prompt';
  }
}

export function getGpsErrorMessage(
  err: GeolocationPositionError | null,
  te: boolean
): string {
  if (!err) {
    return te
      ? 'మీ ఫోన్‌లో GPS అందుబాటులో లేదు.'
      : 'GPS is not supported on this device.';
  }
  if (err.code === err.PERMISSION_DENIED) {
    return te
      ? 'GPS అనుమతి ఆపివేయబడింది. బ్రౌజర్/ఫోన్ సెట్టింగ్స్‌లో Location → Allow చేయండి.'
      : 'Location permission is blocked. Enable Location → Allow in browser/app settings.';
  }
  if (err.code === err.POSITION_UNAVAILABLE) {
    return te
      ? 'ఫోన్‌లో GPS / Location ఆఫ్‌లో ఉంది. దాన్ని ఆన్ చేసి మళ్లీ ప్రయత్నించండి.'
      : 'Device GPS/Location is turned off. Turn it on and try again.';
  }
  return te
    ? 'GPS సిగ్నల్ రావడం ఆలస్యమైంది. మళ్లీ ప్రయత్నించండి లేదా గ్రామం ఎంచుకోండి.'
    : 'GPS timed out. Please retry or select your village manually.';
}

export function requestCurrentGps(
  onSuccess: (coords: GpsPosition) => void,
  onError: (message: string, err: GeolocationPositionError | null) => void,
  te: boolean,
  options?: { highAccuracy?: boolean }
): void {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    onError(getGpsErrorMessage(null, te), null);
    return;
  }

  const preferHigh = options?.highAccuracy ?? false;

  const fallbackRequest = () => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onSuccess({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        });
      },
      (err) => {
        onError(getGpsErrorMessage(err, te), err);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    );
  };

  if (!preferHigh) {
    fallbackRequest();
    return;
  }

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      onSuccess({
        lat: Number(pos.coords.latitude.toFixed(5)),
        lng: Number(pos.coords.longitude.toFixed(5)),
      });
    },
    (err) => {
      // Retry once with coarse/network location on timeout or unavailable GPS
      if (err.code === err.PERMISSION_DENIED) {
        onError(getGpsErrorMessage(err, te), err);
      } else {
        fallbackRequest();
      }
    },
    { enableHighAccuracy: true, timeout: 7000, maximumAge: 30000 }
  );
}

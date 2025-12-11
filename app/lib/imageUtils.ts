export const getProfileImageSource = (
  profile_picture: string | null,
  fallback: any
) => {
  return profile_picture ? { uri: profile_picture } : fallback;
};

export const getImageSourceWithFallback = (
  uri: string | null,
  fallback: any
) => {
  return uri ? { uri } : fallback;
};

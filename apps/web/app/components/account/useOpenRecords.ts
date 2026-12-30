import { useRouter } from "@tanstack/react-router";

/**
 * Returns what opens the saves after a login. No screen of the user before may
 * be shown again: neither one that was loaded, nor the one that is left.
 */
export function useOpenRecords(): (
  options?: Readonly<{ replace?: boolean }>,
) => Promise<void> {
  const router = useRouter();
  return async ({ replace = false } = {}) => {
    router.clearCache();
    await router.navigate({ to: "/saves", replace });
    router.clearCache();
  };
}

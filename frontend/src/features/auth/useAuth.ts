import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {authApi} from '@/src/shared/api/endpoints';
import {queryKeys} from '@/src/shared/api/queryKeys';
import {ApiError} from '@/src/shared/api/errors';
import {audioController} from '@/src/features/player/audioController';
import {usePlayerStore} from '@/src/stores/playerStore';
import {useToastStore} from '@/src/stores/toastStore';
import type {
  ChangePasswordPayload,
  LoginPayload,
  RegisterPayload,
  UpdateProfilePayload,
  User,
} from '@/src/shared/types/api';

export function useCurrentUser() {
  return useQuery<User | null>({
    queryKey: queryKeys.users.me,
    queryFn: async ({signal}) => {
      try {
        return await authApi.me(signal);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          return null;
        }
        throw err;
      }
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

export function useLoginMutation() {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);

  return useMutation({
    mutationFn: (payload: LoginPayload) => authApi.login(payload),
    onSuccess: (user) => {
      queryClient.setQueryData(queryKeys.users.me, user);
      void queryClient.invalidateQueries({queryKey: queryKeys.tracks.all});
      void queryClient.invalidateQueries({queryKey: queryKeys.users.likesPrefix});
      void queryClient.invalidateQueries({queryKey: queryKeys.users.historyPrefix});
      void queryClient.invalidateQueries({queryKey: queryKeys.playlists.minePrefix});
      pushToast('success', `Добро пожаловать, ${user.username}`);
    },
  });
}

export function useRegisterMutation() {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);

  return useMutation({
    mutationFn: (payload: RegisterPayload) => authApi.register(payload),
    onSuccess: (user) => {
      queryClient.setQueryData(queryKeys.users.me, user);
      void queryClient.invalidateQueries({queryKey: queryKeys.tracks.all});
      void queryClient.invalidateQueries({queryKey: queryKeys.playlists.minePrefix});
      pushToast('success', 'Аккаунт успешно создан');
    },
  });
}

export function clearPrivateClientState(queryClient: ReturnType<typeof useQueryClient>) {
  audioController.configureHistory(false, null);
  audioController.stopAndReset();
  usePlayerStore.getState().resetPlayer();
  queryClient.setQueryData(queryKeys.users.me, null);
  queryClient.removeQueries({queryKey: queryKeys.users.likesPrefix});
  queryClient.removeQueries({queryKey: queryKeys.users.historyPrefix});
  queryClient.removeQueries({queryKey: queryKeys.playlists.minePrefix});
  queryClient.removeQueries({queryKey: ['playlists', 'detail']});
  queryClient.removeQueries({queryKey: queryKeys.admin.all});
  void queryClient.invalidateQueries({queryKey: queryKeys.tracks.all});
}

export function useLogoutMutation() {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);

  return useMutation({
    mutationFn: () => authApi.logout(),
    onSuccess: () => {
      clearPrivateClientState(queryClient);
      pushToast('info', 'Вы вышли из аккаунта');
    },
  });
}

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);

  return useMutation({
    mutationFn: (payload: UpdateProfilePayload) => authApi.updateProfile(payload),
    onSuccess: (user) => {
      queryClient.setQueryData(queryKeys.users.me, user);
      pushToast('success', 'Профиль обновлён');
    },
    onError: (err) => {
      pushToast('error', err instanceof Error ? err.message : 'Не удалось обновить профиль');
    },
  });
}

export function useChangePasswordMutation() {
  const queryClient = useQueryClient();
  const pushToast = useToastStore((s) => s.push);

  return useMutation({
    mutationFn: (payload: ChangePasswordPayload) => authApi.changePassword(payload),
    onSuccess: () => {
      // Contract §3: PUT /users/me/password revokes refresh sessions, clears cookies, requires re-login
      clearPrivateClientState(queryClient);
      pushToast('info', 'Пароль изменён. Пожалуйста, войдите снова.');
    },
    onError: (err) => {
      pushToast('error', err instanceof Error ? err.message : 'Не удалось изменить пароль');
    },
  });
}

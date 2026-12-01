import {lazy} from 'react';
import {BrowserRouter, Route, Routes} from 'react-router-dom';
import {AppShell} from '@/src/app/layouts/AppShell';
import {ProtectedRoute} from '@/src/app/router/ProtectedRoute';

const HomePage = lazy(() => import('@/src/pages/HomePage'));
const SearchPage = lazy(() => import('@/src/pages/SearchPage'));
const CatalogPage = lazy(() => import('@/src/pages/CatalogPage'));
const TrackPage = lazy(() => import('@/src/pages/TrackPage'));
const ArtistPage = lazy(() => import('@/src/pages/ArtistPage'));
const AlbumPage = lazy(() => import('@/src/pages/AlbumPage'));
const LibraryPage = lazy(() => import('@/src/pages/LibraryPage'));
const LikesPage = lazy(() => import('@/src/pages/LikesPage'));
const HistoryPage = lazy(() => import('@/src/pages/HistoryPage'));
const PlaylistsPage = lazy(() => import('@/src/pages/PlaylistsPage'));
const PlaylistDetailPage = lazy(() => import('@/src/pages/PlaylistDetailPage'));
const ProfilePage = lazy(() => import('@/src/pages/ProfilePage'));
const SettingsPage = lazy(() => import('@/src/pages/SettingsPage'));
const LoginPage = lazy(() => import('@/src/pages/LoginPage'));
const RegisterPage = lazy(() => import('@/src/pages/RegisterPage'));
const AdminPage = lazy(() => import('@/src/pages/AdminPage'));
const NotFoundPage = lazy(() => import('@/src/pages/NotFoundPage'));

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell />}>
          <Route index element={<HomePage />} />
          <Route path="search" element={<SearchPage />} />
          <Route path="catalog" element={<CatalogPage />} />
          <Route path="tracks/:id" element={<TrackPage />} />
          <Route path="artists/:id" element={<ArtistPage />} />
          <Route path="albums/:id" element={<AlbumPage />} />

          <Route
            path="library"
            element={
              <ProtectedRoute>
                <LibraryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="library/likes"
            element={
              <ProtectedRoute>
                <LikesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="library/history"
            element={
              <ProtectedRoute>
                <HistoryPage />
              </ProtectedRoute>
            }
          />

          <Route path="playlists" element={<PlaylistsPage />} />
          <Route path="playlists/:id" element={<PlaylistDetailPage />} />

          <Route
            path="profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="settings"
            element={
              <ProtectedRoute>
                <SettingsPage />
              </ProtectedRoute>
            }
          />

          <Route path="login" element={<LoginPage />} />
          <Route path="register" element={<RegisterPage />} />

          <Route
            path="admin"
            element={
              <ProtectedRoute requiredRole="admin">
                <AdminPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

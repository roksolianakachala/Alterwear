import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { RequireRole } from '@/entities/session/require-role';
import { RequireSession } from '@/entities/session/require-session';
import { SessionProvider } from '@/entities/session/session';
import { AccountPage } from '@/pages/account-page';
import { AdminCostumePage } from '@/pages/admin-costume-page';
import { AdminCostumesPage } from '@/pages/admin-costumes-page';
import { AdminDiscountsPage } from '@/pages/admin-discounts-page';
import { AdminLogPage } from '@/pages/admin-log-page';
import { AdminReferencesPage } from '@/pages/admin-references-page';
import { AdminRulesPage } from '@/pages/admin-rules-page';
import { AdminUsersPage } from '@/pages/admin-users-page';
import { BookingPage } from '@/pages/booking-page';
import { BookingsPage } from '@/pages/bookings-page';
import { CatalogPage } from '@/pages/catalog-page';
import { ConstructorPage } from '@/pages/constructor-page';
import { ContactsPage } from '@/pages/contacts-page';
import { CostumePage } from '@/pages/costume-page';
import { ErrorPage } from '@/pages/error-page';
import { FamilyBookingPage } from '@/pages/family-booking-page';
import { FamilyPage } from '@/pages/family-page';
import { FavoritesPage } from '@/pages/favorites-page';
import { HomePage } from '@/pages/home-page';
import { LoginPage } from '@/pages/login-page';
import { LooksPage } from '@/pages/looks-page';
import { ManagerBookingPage } from '@/pages/manager-booking-page';
import { ManagerBookingsPage } from '@/pages/manager-bookings-page';
import { ManagerCalendarPage } from '@/pages/manager-calendar-page';
import { ManagerCashPage } from '@/pages/manager-cash-page';
import { ManagerExceptionsPage } from '@/pages/manager-exceptions-page';
import { ManagerItemsPage } from '@/pages/manager-items-page';
import { ManagerOrderPage } from '@/pages/manager-order-page';
import { ManagerOrdersPage } from '@/pages/manager-orders-page';
import { ManagerOverviewPage } from '@/pages/manager-overview-page';
import { ManagerReviewsPage } from '@/pages/manager-reviews-page';
import { MatchingPage } from '@/pages/matching-page';
import { MeasurementsPage } from '@/pages/measurements-page';
import { NewPasswordPage } from '@/pages/new-password-page';
import { NotFoundPage } from '@/pages/not-found-page';
import { NotificationsPage } from '@/pages/notifications-page';
import { OrderPage } from '@/pages/order-page';
import { OrdersPage } from '@/pages/orders-page';
import { PrivacyPage } from '@/pages/privacy-page';
import { TailoringPage } from '@/pages/tailoring-page';
import { ApiError } from '@/shared/api/http';
import { loadDictionary } from '@/shared/i18n/translate';
import { AccountLayout } from '@/widgets/account-layout';
import { Layout } from '@/widgets/layout';
import { ManagerLayout } from '@/widgets/manager-layout';
import './styles.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Помилку в самому запиті повтор не виправить, збій сервера чи мережі може.
      retry: (count, error) => count < 2 && !(error instanceof ApiError && error.status >= 400 && error.status < 500),
    },
  },
});

const router = createBrowserRouter([
  {
    element: <Layout />,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'catalog', element: <CatalogPage /> },
      { path: 'costumes/:id', element: <CostumePage /> },
      { path: 'matching', element: <MatchingPage /> },
      { path: 'constructor', element: <ConstructorPage /> },
      { path: 'family', element: <FamilyPage /> },
      { path: 'tailoring', element: <TailoringPage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'contacts', element: <ContactsPage /> },
      { path: 'privacy', element: <PrivacyPage /> },
      { path: 'new-password', element: <NewPasswordPage /> },
      {
        element: <RequireSession />,
        children: [
          {
            element: <AccountLayout />,
            children: [
              { path: 'bookings', element: <BookingsPage /> },
              { path: 'orders', element: <OrdersPage /> },
              { path: 'favorites', element: <FavoritesPage /> },
              { path: 'looks', element: <LooksPage /> },
              { path: 'measurements', element: <MeasurementsPage /> },
              { path: 'notifications', element: <NotificationsPage /> },
              { path: 'account', element: <AccountPage /> },
            ],
          },
          { path: 'bookings/:id', element: <BookingPage /> },
          { path: 'bookings/family/:id', element: <FamilyBookingPage /> },
          { path: 'orders/:id', element: <OrderPage /> },
          {
            path: 'manager',
            element: <RequireRole role="manager" />,
            children: [
              {
                element: <ManagerLayout />,
                children: [
                  { index: true, element: <ManagerOverviewPage /> },
                  { path: 'exceptions', element: <ManagerExceptionsPage /> },
                  { path: 'bookings', element: <ManagerBookingsPage /> },
                  { path: 'bookings/:id', element: <ManagerBookingPage /> },
                  { path: 'orders', element: <ManagerOrdersPage /> },
                  { path: 'orders/:id', element: <ManagerOrderPage /> },
                  { path: 'items', element: <ManagerItemsPage /> },
                  { path: 'calendar', element: <ManagerCalendarPage /> },
                  { path: 'cash', element: <ManagerCashPage /> },
                  {
                    path: 'labels',
                    lazy: async () => ({ Component: (await import('@/pages/manager-labels-page')).ManagerLabelsPage }),
                  },
                  { path: 'reviews', element: <ManagerReviewsPage /> },
                  {
                    element: <RequireRole role="admin" />,
                    children: [
                      { path: 'costumes', element: <AdminCostumesPage /> },
                      { path: 'costumes/new', element: <AdminCostumePage key="new" /> },
                      { path: 'costumes/:id', element: <AdminCostumePage key="edit" /> },
                      { path: 'references', element: <AdminReferencesPage /> },
                      { path: 'discounts', element: <AdminDiscountsPage /> },
                      { path: 'rules', element: <AdminRulesPage /> },
                      { path: 'users', element: <AdminUsersPage /> },
                      { path: 'log', element: <AdminLogPage /> },
                    ],
                  },
                  {
                    path: 'analytics',
                    // Бібліотека графіків велика, тому вантажиться лише разом із цією сторінкою.
                    lazy: async () => ({ Component: (await import('@/pages/manager-analytics-page')).ManagerAnalyticsPage }),
                  },
                ],
              },
            ],
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

// Без словника сайт лишається українським.
await loadDictionary().catch(() => undefined);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <RouterProvider router={router} />
      </SessionProvider>
    </QueryClientProvider>
  </StrictMode>,
);

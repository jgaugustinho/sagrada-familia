import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import DashboardLayout from '@/layouts/DashboardLayout.vue';
import DashboardOverviewView from '@/views/DashboardOverviewView.vue';
import CategoriesView from '@/views/CategoriesView.vue';
import LoginView from '@/views/LoginView.vue';
import ModulePlaceholderView from '@/views/ModulePlaceholderView.vue';
import ProductEditorView from '@/views/ProductEditorView.vue';
import ProductListView from '@/views/ProductListView.vue';

declare module 'vue-router' {
  interface RouteMeta {
    title?: string;
    section?: string;
    activeNav?: string;
    requiresAuth?: boolean;
    guestOnly?: boolean;
    parentRoute?: {
      label: string;
      name: string;
    };
  }
}

const router = createRouter( {
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      redirect: { name: 'login' }
    },
    {
      path: '/login',
      name: 'login',
      component: LoginView,
      meta: { title: 'Entrar', guestOnly: true }
    },
    {
      path: '/',
      component: DashboardLayout,
      meta: { requiresAuth: true },
      children: [
        {
          path: 'dashboard',
          name: 'dashboard',
          component: DashboardOverviewView,
          meta: { title: 'Visão Geral', section: 'Principal' }
        },
        {
          path: 'produtos',
          name: 'products',
          component: ProductListView,
          meta: { title: 'Produtos', section: 'Catálogo' }
        },
        {
          path: 'produtos/novo',
          name: 'product-create',
          component: ProductEditorView,
          meta: {
            title: 'Novo Produto',
            section: 'Catálogo',
            activeNav: 'products',
            parentRoute: { label: 'Produtos', name: 'products' }
          }
        },
        {
          path: 'produtos/:id/editar',
          name: 'product-edit',
          component: ProductEditorView,
          meta: {
            title: 'Editar Produto',
            section: 'Catálogo',
            activeNav: 'products',
            parentRoute: { label: 'Produtos', name: 'products' }
          }
        },
        {
          path: 'categorias',
          name: 'categories',
          component: CategoriesView,
          meta: { title: 'Categorias', section: 'Catálogo' }
        },
        {
          path: 'tags',
          name: 'tags',
          component: ModulePlaceholderView,
          props: { moduleKey: 'tags' },
          meta: { title: 'Tags', section: 'Catálogo' }
        },
        {
          path: 'atributos',
          name: 'attributes',
          component: ModulePlaceholderView,
          props: { moduleKey: 'attributes' },
          meta: { title: 'Atributos', section: 'Catálogo' }
        },
        {
          path: 'pedidos',
          name: 'orders',
          component: ModulePlaceholderView,
          props: { moduleKey: 'orders' },
          meta: { title: 'Pedidos', section: 'Comercial' }
        },
        {
          path: 'clientes',
          name: 'clients',
          component: ModulePlaceholderView,
          props: { moduleKey: 'clients' },
          meta: { title: 'Clientes', section: 'Comercial' }
        },
        {
          path: 'cupons',
          name: 'coupons',
          component: ModulePlaceholderView,
          props: { moduleKey: 'coupons' },
          meta: { title: 'Cupons', section: 'Comercial' }
        },
        {
          path: 'relatorios',
          name: 'reports',
          component: ModulePlaceholderView,
          props: { moduleKey: 'reports' },
          meta: { title: 'Relatórios', section: 'Gestão' }
        },
        {
          path: 'configuracoes',
          name: 'settings',
          component: ModulePlaceholderView,
          props: { moduleKey: 'settings' },
          meta: { title: 'Configurações', section: 'Gestão' }
        }
      ]
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: { name: 'dashboard' }
    }
  ]
} );

router.beforeEach( async ( targetRoute ) => {
  const auth = useAuthStore();

  // Restore session once on initial page load before deciding route access.
  if ( !auth.initialized ) {
    await auth.fetchSession();
  }

  const requiresAuth = targetRoute.matched.some( ( record ) => record.meta.requiresAuth );
  if ( requiresAuth && !auth.isAuthenticated ) {
    return {
      name: 'login',
      query: targetRoute.fullPath !== '/dashboard' ? { redirect: targetRoute.fullPath } : undefined
    };
  }

  if ( targetRoute.meta.guestOnly && auth.isAuthenticated ) {
    return { name: 'dashboard' };
  }
} );

router.afterEach( ( targetRoute ) => {
  const pageTitle = typeof targetRoute.meta.title === 'string' ? targetRoute.meta.title : '';
  document.title = pageTitle ? `${ pageTitle } | Painel Sagrada Família` : 'Painel Sagrada Família';
} );

export default router;

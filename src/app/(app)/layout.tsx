
"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, Users, Package, DollarSign, ShoppingCart, LogOut, StickyNote, UserCog, Truck, History, Menu, BellRing, Send, Trophy, ChevronLeft, ChevronRight } from "lucide-react";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { AppLogo } from "@/components/app-logo";
import type { AppModule, AppModulePermissions } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { useNotifications } from "@/hooks/use-notifications";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";


const allNavItems = [
  { href: "/dashboard", label: "Início", icon: LayoutDashboard, "aria-label": "Página Inicial", module: "dashboard" as const },
  { href: "/customers", label: "Clientes", icon: Users, "aria-label": "Gerenciar Clientes", module: "customers" as const },
  { href: "/products", label: "Produtos", icon: Package, "aria-label": "Gerenciar Produtos", module: "products" as const },
  { href: "/sales", label: "Vendas", icon: ShoppingCart, "aria-label": "Registrar Vendas", module: "sales" as const },
  { href: "/deliveries", label: "Entregas", icon: Truck, "aria-label": "Gerenciar Entregas", module: "deliveries" as const },
  { href: "/notes", label: "Anotações", icon: StickyNote, "aria-label": "Gerenciar Anotações", module: "notes" as const },
  { href: "/financial", label: "Financeiro", icon: DollarSign, "aria-label": "Gerenciar Financeiro", module: "financial" as const },
  { href: "/ranking", label: "Ranking", icon: Trophy, "aria-label": "Ver Ranking de Vendas", module: "ranking" as const },
  { href: "/users", label: "Usuários", icon: UserCog, "aria-label": "Gerenciar Usuários", module: "users" as const },
  { href: "/system-logs", label: "Log do Sistema", icon: History, "aria-label": "Ver Logs do Sistema", module: "system_logs" as const },
];

const routePermissionMap: Record<string, AppModule | 'dashboard' | undefined> = {
  '/dashboard': 'dashboard',
  '/customers': 'customers',
  '/products': 'products',
  '/sales': 'sales',
  '/deliveries': 'deliveries',
  '/notes': 'notes',
  '/financial': 'financial',
  '/ranking': 'ranking',
  '/users': 'users',
  '/system-logs': 'system_logs',
};

const Clock = () => {
  const [currentTime, setCurrentTime] = React.useState(new Date());

  React.useEffect(() => {
    const timerId = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timerId);
  }, []);

  return (
    <p className="text-xs text-muted-foreground font-mono mt-1">
        {currentTime.toLocaleDateString('pt-BR')} {currentTime.toLocaleTimeString('pt-BR')}
    </p>
  );
};


export default function AppLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();
  const isMobile = useIsMobile();
  const { permission, requestPermission, checkAndNotifyTodaysDeliveries } = useNotifications();


  const [isAuthenticated, setIsAuthenticated] = React.useState(false);
  const [currentUsername, setCurrentUsername] = React.useState<string | null>(null);
  const [currentUserPermissions, setCurrentUserPermissions] = React.useState<AppModulePermissions | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [visibleNavItems, setVisibleNavItems] = React.useState(allNavItems);
  const [showPermissionBanner, setShowPermissionBanner] = React.useState(false);
  const [isMobileSheetOpen, setIsMobileSheetOpen] = React.useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = React.useState(false);

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      const loggedIn = localStorage.getItem('isLoggedIn_picotelaria');
      const permissionsString = localStorage.getItem('picotelaria_user_permissions');
      const username = localStorage.getItem('picotelaria_username');

      if (!loggedIn) {
        router.push('/login');
        return;
      }
      
      setIsAuthenticated(true);
      setCurrentUsername(username);

      if (permissionsString) {
        try {
          const permissions = JSON.parse(permissionsString) as AppModulePermissions;
          setCurrentUserPermissions(permissions);
        } catch (error) {
          console.error("Erro ao parsear permissões do localStorage:", error);
          localStorage.removeItem('picotelaria_user_permissions');
          localStorage.removeItem('isLoggedIn_picotelaria');
          localStorage.removeItem('picotelaria_username');
          router.push('/login');
          toast({title: "Erro de sessão", description: "Suas permissões estão inválidas. Faça login novamente.", variant: "destructive"});
          return;
        }
      } else {
        console.warn("Logado mas sem string de permissões no localStorage. Deslogando.");
        localStorage.removeItem('isLoggedIn_picotelaria');
        localStorage.removeItem('picotelaria_username');
        router.push('/login');
        toast({title: "Erro de sessão", description: "Não foi possível carregar suas permissões. Faça login novamente.", variant: "destructive"});
        return;
      }
      setIsLoading(false);
    }
  }, [router, toast]);


  React.useEffect(() => {
    if (!isLoading && isAuthenticated && currentUserPermissions) {
      const currentModuleKey = routePermissionMap[pathname];

      if (currentModuleKey && currentModuleKey !== 'dashboard') {
        const modulePerms = currentUserPermissions[currentModuleKey as AppModule];
        if (!modulePerms || !modulePerms.view) {
          toast({
            title: "Acesso Negado",
            description: `Você não tem permissão para acessar a página ${pathname.substring(1)}. Redirecionando para o Dashboard.`,
            variant: "destructive",
          });
          router.push("/dashboard");
          return; 
        }
      }

      const filtered = allNavItems.filter(item => {
        if (item.module === "dashboard") return true; 
        const modulePerms = currentUserPermissions[item.module as AppModule];
        return modulePerms && modulePerms.view;
      });
      setVisibleNavItems(filtered);
    } else if (!isLoading && isAuthenticated && !currentUserPermissions) {
        // Handled by the main useEffect
    }

  }, [pathname, isLoading, isAuthenticated, currentUserPermissions, router, toast]);

  React.useEffect(() => {
    // Show banner only if permission has not been explicitly granted or denied
    if (isAuthenticated && permission === 'default') {
        setShowPermissionBanner(true);
    } else {
        setShowPermissionBanner(false);
    }
  }, [isAuthenticated, permission]);

  React.useEffect(() => {
      if (isAuthenticated) {
          // Check for notifications when user is authenticated
          checkAndNotifyTodaysDeliveries();
      }
  }, [isAuthenticated, checkAndNotifyTodaysDeliveries]);

  const handleEnableNotifications = async () => {
    await requestPermission();
    setShowPermissionBanner(false); // Hide banner after user interacts
  };


  const handleLogout = async () => {
    localStorage.removeItem('isLoggedIn_picotelaria');
    localStorage.removeItem('picotelaria_username');
    localStorage.removeItem('picotelaria_user_permissions');
    
    setCurrentUserPermissions(null); 
    setIsAuthenticated(false);
    setCurrentUsername(null);
    
    router.push('/login');
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center min-h-screen">
        <div className="flex flex-col items-center">
          <AppLogo />
          <p className="mt-4 text-muted-foreground">Carregando aplicação...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null; 
  }

  const isDashboardPage = pathname === '/dashboard';

  const DesktopSidebar = () => (
    <aside className={cn("sticky top-0 h-screen transition-all duration-300 ease-in-out bg-card border-r flex flex-col shadow-sm shrink-0 z-10", isSidebarCollapsed ? "w-20" : "w-64 md:w-72")}>
      <div className="p-4 flex flex-col items-center border-b relative">
        <div className={cn("transition-all duration-300 flex items-center justify-center w-full min-h-[40px]", isSidebarCollapsed ? "scale-[0.6] origin-center -mx-4" : "scale-100")}>
          <AppLogo />
        </div>
        <Button
          variant="outline"
          size="icon"
          onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          className="h-6 w-6 mt-2 rounded-full absolute -bottom-3 bg-card border shadow-sm z-20 cursor-pointer hover:bg-accent"
          aria-label={isSidebarCollapsed ? "Expandir menu" : "Retrair menu"}
        >
          {isSidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </Button>
        {/* Username e Clock movidos para a TopBar */}
      </div>
      
      <TooltipProvider delayDuration={0}>
        <div className="flex-1 overflow-y-auto py-4 px-3 space-y-2 custom-scrollbar mt-2">
          {visibleNavItems.map((item) => {
            const isActive = pathname === item.href;
            return (
              <Tooltip key={item.href}>
                <TooltipTrigger asChild>
                  <Button
                    asChild
                    variant={isActive ? "secondary" : "ghost"}
                    className={cn(
                      "justify-start text-sm font-medium transition-colors cursor-pointer",
                      isSidebarCollapsed ? "w-12 h-12 p-3 flex justify-center mx-auto" : "w-full px-4",
                      isActive 
                        ? "bg-primary/10 text-primary hover:bg-primary/15" 
                        : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                    )}
                    aria-label={item['aria-label']}
                  >
                    <Link href={item.href} className={cn("flex items-center w-full", isSidebarCollapsed && "justify-center")}>
                      <item.icon className={cn("h-5 w-5 shrink-0", !isSidebarCollapsed && "mr-3", isActive ? "text-primary" : "text-muted-foreground")} />
                      {!isSidebarCollapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  </Button>
                </TooltipTrigger>
                {isSidebarCollapsed && (
                  <TooltipContent side="right" sideOffset={15} className="font-medium bg-popover text-popover-foreground shadow-md border">
                    {item.label}
                  </TooltipContent>
                )}
              </Tooltip>
            );
          })}
        </div>
      </TooltipProvider>

      {/* Botão de sair movido para a TopBar */}
    </aside>
  );

  const DesktopTopBar = () => (
    <header className="h-16 border-b bg-card flex items-center justify-between px-6 shadow-sm shrink-0 sticky top-0 z-30">
      <div className="flex-1 flex justify-start">
        {/* Placeholder breadcrumbs futuramente */}
      </div>
      <div className="flex-1 flex flex-col items-center justify-center">
        <Clock />
      </div>
      <div className="flex-1 flex justify-end items-center gap-2 sm:gap-4">
        {currentUsername && (
          <div className="text-sm font-medium text-foreground max-w-[150px] truncate hidden md:block">
            {currentUsername}
          </div>
        )}
        <TooltipProvider delayDuration={0}>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" className="relative hover:bg-accent shrink-0" aria-label="Notificações">
                <BellRing className="h-5 w-5 text-muted-foreground" />
                <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-destructive border-[1.5px] border-card animate-pulse" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="font-medium bg-popover text-popover-foreground border">Notificações</TooltipContent>
          </Tooltip>
        </TooltipProvider>
        <Button
          variant="outline"
          size="sm"
          onClick={handleLogout}
          className="text-destructive border-transparent hover:border-destructive/20 hover:text-destructive hover:bg-destructive/10 shrink-0 shadow-none"
          aria-label="Sair do sistema"
        >
          <LogOut className="h-4 w-4 mr-2" />
          <span>Sair</span>
        </Button>
      </div>
    </header>
  );

  const MobileHeader = () => (
    <header className="sticky top-0 z-40 bg-card border-b flex items-center justify-between p-4 shadow-sm">
      <AppLogo />
      <Sheet open={isMobileSheetOpen} onOpenChange={setIsMobileSheetOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="shrink-0" aria-label="Abrir menu">
            <Menu className="h-6 w-6" />
          </Button>
        </SheetTrigger>
        <SheetContent side="right" className="w-[300px] p-0 flex flex-col">
          <SheetHeader className="p-6 border-b text-left">
            <SheetTitle className="sr-only">Menu Principal</SheetTitle>
            <AppLogo />
            {currentUsername && (
              <div className="mt-4">
                <p className="text-sm text-muted-foreground">
                  Logado como <span className="font-semibold text-foreground">{currentUsername}</span>
                </p>
                <div className="mt-1">
                  <Clock />
                </div>
              </div>
            )}
          </SheetHeader>
          <div className="flex-1 overflow-y-auto p-3 space-y-1">
            {visibleNavItems.map((item) => {
              const isActive = pathname === item.href;
              return (
                <SheetClose asChild key={item.href}>
                  <Button
                    asChild
                    variant={isActive ? "secondary" : "ghost"}
                    className={cn(
                      "w-full justify-start text-base",
                      isActive 
                        ? "bg-primary/10 text-primary" 
                        : "text-muted-foreground"
                    )}
                    aria-label={item['aria-label']}
                  >
                    <Link href={item.href} className="flex items-center p-3">
                      <item.icon className={cn("mr-3 h-5 w-5", isActive ? "text-primary" : "")} />
                      {item.label}
                    </Link>
                  </Button>
                </SheetClose>
              );
            })}
          </div>
          <div className="p-4 border-t">
            <Button
              variant="ghost"
              onClick={handleLogout}
              className="w-full justify-start text-destructive hover:text-destructive hover:bg-destructive/10"
              aria-label="Sair do sistema"
            >
              <LogOut className="mr-3 h-5 w-5" />
              Desconectar
            </Button>
          </div>
        </SheetContent>
      </Sheet>
    </header>
  );

  return (
    <div className="flex min-h-screen bg-muted/20">
      {!isMobile && <DesktopSidebar />}
      <div className="flex-1 flex flex-col min-w-0">
        {!isMobile && <DesktopTopBar />}
        {isMobile && <MobileHeader />}
        <main className={cn("flex-1 p-4 sm:p-6 md:p-8 overflow-x-hidden", { 'flex-1': !isDashboardPage })}>
          {showPermissionBanner && (
            <Alert className="mb-6 shadow-sm border-primary/50 bg-card">
              <BellRing className="h-4 w-4 text-primary" />
              <AlertTitle className="font-headline">Notificações</AlertTitle>
              <AlertDescription className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mt-2 sm:mt-0">
                <span>Deseja receber alertas automáticos e avisos do sistema?</span>
                <Button onClick={handleEnableNotifications} size="sm" className="shrink-0 w-full sm:w-auto">
                  Ativar agora
                </Button>
              </AlertDescription>
            </Alert>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}

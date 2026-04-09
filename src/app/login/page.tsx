
"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { AppLogo } from "@/components/app-logo";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, query, where, getDocs } from "firebase/firestore";
import type { User, AppModulePermissions, AppModule } from "@/lib/types";
import { APP_MODULES } from "@/lib/types";
import { PartyPopper, Gift, Cake, Box } from "lucide-react";
import { cn } from "@/lib/utils";


const getDefaultPermissions = (): AppModulePermissions => {
  const permissions = {} as AppModulePermissions;
  for (const moduleName of APP_MODULES) {
    let defaultView = false;
    if (moduleName === 'system_logs') defaultView = false; // 'rapha' permissions are handled separately

    permissions[moduleName] = {
      view: defaultView,
      add: false,
      edit: false,
      delete: false,
    };
  }
  return permissions;
};

export default function LoginPage() {
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ message: string; type: 'error' | 'success' } | null>(null);
  const router = useRouter();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setFeedback(null);

    if (!db) {
      setFeedback({ message: "Erro de configuração do sistema.", type: 'error' });
      setIsLoading(false);
      return;
    }

    try {
      const usersCollectionRef = collection(db, "users");
      const q = query(usersCollectionRef, where("username", "==", username));
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        setFeedback({ message: "Usuário não encontrado.", type: 'error' });
        setIsLoading(false);
        return;
      }

      const userDoc = querySnapshot.docs[0];
      const userData = userDoc.data() as User;

      if (userData.password === password) {
        setFeedback({ message: "Login bem-sucedido! Redirecionando...", type: 'success' });
        localStorage.setItem("isLoggedIn_picotelaria", "true");
        localStorage.setItem("picotelaria_username", userData.username);
        
        let completePermissions: AppModulePermissions = getDefaultPermissions();

        if (userData.username === 'rapha') {
          // Grant all permissions to 'rapha'
          for (const moduleKey of APP_MODULES) {
            completePermissions[moduleKey as AppModule] = { view: true, add: true, edit: true, delete: true };
          }
        } else if (userData.permissions) {
          for (const moduleKey of APP_MODULES) { 
            const typedModuleKey = moduleKey as AppModule; 
            if (userData.permissions[typedModuleKey]) {
              completePermissions[typedModuleKey] = {
                ...completePermissions[typedModuleKey], 
                ...userData.permissions[typedModuleKey], 
              };
            }
          }
        }
        
        localStorage.setItem("picotelaria_user_permissions", JSON.stringify(completePermissions));
        
        if (!userData.permissions || Object.keys(userData.permissions).length === 0) {
            if(userData.username !== 'rapha') {
             console.warn(`User ${userData.username} logged in with permissions missing or empty from Firestore. Applied default (all false) permissions for any missing modules.`);
            }
        }
        setTimeout(() => router.push("/dashboard"), 500);
      } else {
        setFeedback({ message: "Senha inválida.", type: 'error' });
        setIsLoading(false);
      }
    } catch (error) {
      console.error("Erro durante o login:", error);
      setFeedback({ message: "Ocorreu um problema ao tentar fazer login.", type: 'error' });
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center justify-start p-4 py-16 sm:py-20 md:py-24">
      <div className="mb-8 relative inline-block">
        <Cake className="absolute -top-4 -left-16 h-12 w-12 text-pink-400 -rotate-[25deg] opacity-80" />
        <Gift className="absolute -bottom-4 -left-12 h-10 w-10 text-cyan-400 rotate-[15deg] opacity-80" />
        <PartyPopper className="absolute -top-4 -right-16 h-12 w-12 text-amber-400 rotate-[25deg] opacity-80" />
        <Box className="absolute -bottom-4 -right-12 h-10 w-10 text-lime-400 -rotate-[15deg] opacity-80" />

        <AppLogo />
        <div className="logo-pulse-ring"></div>
      </div>
      <Card className="w-full max-w-sm shadow-xl rounded-lg bg-card">
        <CardHeader className="text-center space-y-1">
          <CardTitle className="text-2xl font-headline">Login</CardTitle>
          <CardDescription>Acesse o painel ADM Picotelaria</CardDescription>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="username">Usuário</Label>
              <Input
                id="username"
                type="text"
                placeholder="Nome de usuário"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                required
                disabled={isLoading}
                className="rounded-md"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Senha</Label>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                disabled={isLoading}
                className="rounded-md"
              />
            </div>
          </CardContent>
          <CardFooter>
            <Button type="submit" className="w-full rounded-md" disabled={isLoading}>
              {isLoading ? "Entrando..." : "Entrar"}
            </Button>
          </CardFooter>
        </form>
        {feedback && (
          <div className="px-6 pb-4 -mt-2">
            <p className={cn(
              "text-sm text-center font-medium",
              feedback.type === 'error' ? 'text-destructive' : 'text-green-600'
            )}>
              {feedback.message}
            </p>
          </div>
        )}
      </Card>
      
      <Dialog>
        <DialogTrigger asChild>
          <Button className="mt-6 px-4 bg-[#303030] text-white hover:bg-[#404040]">
            Sobre o App
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Sobre o Picotelaria APP</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
             <p className="font-semibold text-foreground">Versão do app 1.1.0</p>
             <div className="text-sm text-muted-foreground space-y-2">
                <p>• Sistema de notificações implementado, ative as notificações ao abrir o APP.</p>
                <p>• Exportação em Excel implementada no Card Log de Sistema.</p>
             </div>
             <p className="pt-4 text-xs text-muted-foreground">Desenvolvido por Bilugates Soluções em T.I</p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

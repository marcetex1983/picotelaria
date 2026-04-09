
"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { userSchema, type UserFormData } from "@/lib/schemas"; 
import type { User, AppModule, UserActionPermissions } from "@/lib/types";
import { APP_MODULES } from "@/lib/types"; 
import { Separator } from "@/components/ui/separator";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface UserFormProps {
  user?: User | null;
  onSubmit: (data: UserFormData) => void;
  onCancel: () => void;
  isEditing: boolean;
}

const moduleLabels: Record<AppModule, string> = {
  customers: "Clientes",
  products: "Produtos",
  sales: "Vendas",
  deliveries: "Entregas",
  notes: "Notas",
  financial: "Financeiro",
  ranking: "Ranking",
  users: "Usuários (Gerenciamento)",
  system_logs: "Log do Sistema",
};

const permissionLabels: Record<keyof UserActionPermissions, string> = {
  view: "Visualizar",
  add: "Adicionar",
  edit: "Editar",
  delete: "Excluir",
};

const getDefaultPermissions = (): UserFormData['permissions'] => {
  const permissions = {} as UserFormData['permissions'];
  for (const moduleName of APP_MODULES) {
    permissions[moduleName] = {
      view: moduleName === 'system_logs' ? false : false, // Default view for system_logs is also false, except for 'rapha'
      add: false,
      edit: false,
      delete: false,
    };
  }
  return permissions;
};

export function UserForm({ user, onSubmit, onCancel, isEditing }: UserFormProps) {
  const defaultPerms = getDefaultPermissions();
  let initialPermissions = defaultPerms;

  if (user?.permissions) {
    initialPermissions = { ...defaultPerms }; // Start with defaults
    for (const moduleKey of APP_MODULES) {
      const typedModuleKey = moduleKey as AppModule;
      if (user.permissions[typedModuleKey]) {
        initialPermissions[typedModuleKey] = {
          ...defaultPerms[typedModuleKey], // Ensure all actions are present
          ...user.permissions[typedModuleKey], // Override with user's specific permissions
        };
      }
    }
  }
   if (isEditing && user?.username === "rapha") {
    for (const moduleKey of APP_MODULES) {
        const typedModuleKey = moduleKey as AppModule;
        initialPermissions[typedModuleKey] = { view: true, add: true, edit: true, delete: true };
    }
  }


  const form = useForm<UserFormData>({
    resolver: zodResolver(userSchema),
    defaultValues: {
      username: user?.username || "",
      password: "", 
      confirmPassword: "",
      permissions: initialPermissions, 
    },
  });

  const isSubmitting = form.formState.isSubmitting;
  const isRaphaAdmin = isEditing && user?.username === "rapha";

  const handleSubmit = (data: UserFormData) => {
    let dataToSubmit = { ...data };

    if (isEditing && !data.password) { 
      delete dataToSubmit.password;
      delete dataToSubmit.confirmPassword;
    }

    if (isRaphaAdmin) {
      dataToSubmit.username = user!.username; 
      // For 'rapha', ensure all permissions are true
      const raphaPermissions = {} as UserFormData['permissions'];
      for (const moduleName of APP_MODULES) {
        raphaPermissions[moduleName] = { view: true, add: true, edit: true, delete: true };
      }
      dataToSubmit.permissions = raphaPermissions;
    }
    onSubmit(dataToSubmit);
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormField
            control={form.control}
            name="username"
            render={({ field }) => (
                <FormItem>
                <FormLabel>Nome de Usuário</FormLabel>
                <FormControl>
                    <Input placeholder="Ex: joao.silva" {...field} disabled={isSubmitting || isRaphaAdmin} />
                </FormControl>
                {isRaphaAdmin && <FormDescription className="text-xs">O nome de usuário 'rapha' não pode ser alterado.</FormDescription>}
                <FormMessage />
                </FormItem>
            )}
            />
            <div> </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
                <FormItem>
                <FormLabel>{isEditing ? "Nova Senha (deixe em branco para não alterar)" : "Senha"}</FormLabel>
                <FormControl>
                    <Input type="password" placeholder="••••••••" {...field} disabled={isSubmitting} />
                </FormControl>
                <FormMessage />
                </FormItem>
            )}
            />
            <FormField
            control={form.control}
            name="confirmPassword"
            render={({ field }) => (
                <FormItem>
                <FormLabel>Confirmar {isEditing ? "Nova Senha" : "Senha"}</FormLabel>
                <FormControl>
                    <Input type="password" placeholder="••••••••" {...field} disabled={isSubmitting} />
                </FormControl>
                <FormMessage />
                </FormItem>
            )}
            />
        </div>

        <Separator />

        <Card>
            <CardHeader>
                <CardTitle className="text-lg font-medium">Permissões por Módulo</CardTitle>
            </CardHeader>
            <CardContent>
                {isRaphaAdmin && <FormDescription className="text-xs mb-4">O usuário 'rapha' possui todas as permissões e não podem ser alteradas.</FormDescription>}
                <ScrollArea className="h-[300px] pr-3">
                    <div className="space-y-4">
                    {Object.keys(moduleLabels).map((moduleKey) => {
                        const moduleName = moduleKey as AppModule;
                        return (
                        <div key={moduleName} className="space-y-2 p-3 border rounded-md">
                            <h4 className="font-semibold text-md text-primary">{moduleLabels[moduleName]}</h4>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-2">
                            {Object.keys(permissionLabels).map((permissionKey) => {
                                const actionKey = permissionKey as keyof UserActionPermissions;
                                return (
                                <FormField
                                    key={`${moduleName}-${actionKey}`}
                                    control={form.control}
                                    name={`permissions.${moduleName}.${actionKey}`}
                                    render={({ field }) => (
                                    <FormItem className="flex flex-row items-center space-x-2 space-y-0">
                                        <FormControl>
                                        <Checkbox
                                            checked={field.value}
                                            onCheckedChange={field.onChange}
                                            disabled={isSubmitting || isRaphaAdmin} 
                                            aria-label={`${permissionLabels[actionKey]} para ${moduleLabels[moduleName]}`}
                                        />
                                        </FormControl>
                                        <FormLabel className="text-sm font-normal cursor-pointer">
                                        {permissionLabels[actionKey]}
                                        </FormLabel>
                                    </FormItem>
                                    )}
                                />
                                );
                            })}
                            </div>
                        </div>
                        );
                    })}
                    </div>
                </ScrollArea>
                 {form.formState.errors.permissions && (
                    <FormMessage className="mt-2">
                        {(form.formState.errors.permissions as any)?.root?.message || "Erro nas permissões."}
                    </FormMessage>
                )}
            </CardContent>
        </Card>
        

        <div className="flex justify-end gap-2 pt-4">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
            Cancelar
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? (user ? "Salvando..." : "Adicionando...") : (user ? "Salvar Alterações" : "Adicionar Usuário")}
          </Button>
        </div>
      </form>
    </Form>
  );
}

    
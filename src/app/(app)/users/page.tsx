
"use client";

import * as React from "react";
import { PlusCircle, Edit2, Trash2, Loader2, UserCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Card, CardContent } from "@/components/ui/card";
import { UserForm } from "./components/user-form";
import type { User } from "@/lib/types";
import type { UserFormData } from "@/lib/schemas";
import { PageHeader } from "@/components/page-header";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, getDocs, addDoc, doc, updateDoc, deleteDoc, query, orderBy, where } from "firebase/firestore";
import { Badge } from "@/components/ui/badge";
import { addSystemLog } from "@/lib/system-log";

const getPermissionSummary = (permissions: User['permissions']): string => {
  let summary = [];
  if (permissions.users?.view || permissions.users?.add || permissions.users?.edit || permissions.users?.delete) {
    summary.push("Admin Usuários");
  }
   if (permissions.ranking?.view) {
    summary.push("Ranking");
  }
  if (permissions.system_logs?.view) {
     summary.push("Admin Logs");
  }
  const modulesWithView = Object.entries(permissions)
    .filter(([module, perms]) => module !== 'users' && module !== 'system_logs' && module !== 'ranking' && perms.view)
    .map(([module]) => module.charAt(0).toUpperCase() + module.slice(1));
  
  if (modulesWithView.length > 0 && modulesWithView.length < 3) {
    summary.push(...modulesWithView);
  } else if (modulesWithView.length >= 3) {
     summary.push("Módulos Principais");
  }

  if (summary.length === 0) return "Sem Acesso";
  return summary.slice(0, 3).join(', ') + (summary.length > 3 ? '...' : '');
};


export default function UsersPage() {
  const [users, setUsers] = React.useState<User[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isFormDialogOpen, setIsFormDialogOpen] = React.useState(false);
  const [editingUser, setEditingUser] = React.useState<User | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
  const [userToDelete, setUserToDelete] = React.useState<User | null>(null);
  const { toast } = useToast();
  const [currentUsername, setCurrentUsername] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      const username = localStorage.getItem('picotelaria_username');
      setCurrentUsername(username);
    }
  }, []);

  const fetchUsers = React.useCallback(async () => {
    if (!db) {
      setIsLoading(false);
      setUsers([]);
      return;
    }
    setIsLoading(true);
    try {
      const usersCollectionRef = collection(db, "users");
      const q = query(usersCollectionRef, orderBy("username"));
      const data = await getDocs(q);
      const fetchedUsers: User[] = data.docs.map((doc) => ({
        ...doc.data(),
        id: doc.id,
      } as User));
      setUsers(fetchedUsers);
    } catch (error) {
      console.error("Erro ao buscar usuários:", error);
      toast({
        title: "Erro ao buscar usuários",
        description: "Não foi possível carregar a lista de usuários. Tente novamente.",
        variant: "destructive",
      });
      setUsers([]);
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  React.useEffect(() => {
    if (!db) {
      toast({
        title: "Erro de Configuração do Firebase",
        description: "O Firestore não está disponível. Verifique a configuração.",
        variant: "destructive",
      });
      setIsLoading(false);
      setUsers([]);
      return;
    }
    fetchUsers();
  }, [fetchUsers, toast, db]);

  const handleAddUser = () => {
    if (!db) {
      toast({ title: "Erro de Configuração", description: "Firestore não disponível.", variant: "destructive" });
      return;
    }
    setEditingUser(null);
    setIsFormDialogOpen(true);
  };

  const handleEditUser = (user: User) => {
    if (!db) {
      toast({ title: "Erro de Configuração", description: "Firestore não disponível.", variant: "destructive" });
      return;
    }
    setEditingUser(user);
    setIsFormDialogOpen(true);
  };

  const openDeleteDialog = (user: User) => {
     if (!db) {
      toast({ title: "Erro de Configuração", description: "Firestore não disponível.", variant: "destructive" });
      return;
    }
    if (user.username === "rapha") {
      toast({
        title: "Ação não permitida",
        description: "O usuário administrador 'rapha' não pode ser excluído.",
        variant: "destructive",
      });
      return;
    }
    setUserToDelete(user);
    setIsDeleteDialogOpen(true);
  };

  const confirmDeleteUser = async () => {
    if (!db || !userToDelete) {
      toast({ title: "Erro", description: "Usuário não selecionado para exclusão.", variant: "destructive" });
      setIsDeleteDialogOpen(false);
      return;
    }
    if (userToDelete.username === "rapha") {
      toast({ title: "Ação não permitida", description: "O usuário 'rapha' não pode ser excluído.", variant: "destructive" });
      setIsDeleteDialogOpen(false);
      return;
    }
    try {
      const userDocRef = doc(db, "users", userToDelete.id);
      await deleteDoc(userDocRef);
      toast({
        title: "Usuário excluído!",
        description: `O usuário "${userToDelete.username}" foi removido com sucesso.`,
      });
      await addSystemLog(currentUsername, "Usuário excluído", { userId: userToDelete.id, deletedUsername: userToDelete.username });
      fetchUsers();
    } catch (error) {
      console.error("Erro ao excluir usuário:", error);
      toast({
        title: "Erro ao excluir usuário",
        description: "Não foi possível remover o usuário. Tente novamente.",
        variant: "destructive",
      });
      await addSystemLog(currentUsername, "Falha ao excluir usuário", { userId: userToDelete.id, deletedUsername: userToDelete.username, error: String(error) });
    } finally {
      setUserToDelete(null);
      setIsDeleteDialogOpen(false);
    }
  };

  const handleSubmitForm = async (data: UserFormData) => {
    if (!db) {
      toast({ title: "Erro de Configuração", description: "Firestore não disponível.", variant: "destructive" });
      return;
    }

    const now = new Date().toISOString();
    
    try {
      if (!editingUser || (editingUser && editingUser.username !== data.username && editingUser.username !== "rapha")) {
        const usersCollectionRef = collection(db, "users");
        const q = query(usersCollectionRef, where("username", "==", data.username));
        const existingUserSnap = await getDocs(q);
        if (!existingUserSnap.empty) {
          toast({
            title: "Erro ao salvar usuário",
            description: "Este nome de usuário já está em uso. Por favor, escolha outro.",
            variant: "destructive",
          });
          return;
        }
      }

      if (editingUser) { 
        const userDocRef = doc(db, "users", editingUser.id);
        let updateData: Partial<User> = { 
          updatedAt: now,
        };

        if (editingUser.username === "rapha") {
          if (data.username !== editingUser.username) { 
            toast({ title: "Ação não permitida", description: "Não é possível alterar o nome de usuário da conta 'rapha'.", variant: "destructive" });
            return;
          }
          if (data.password) { 
            // @ts-ignore 
            updateData.password = data.password;
          }
          const raphaPermissions = {} as User['permissions'];
           for (const moduleKey of Object.keys(data.permissions) as (keyof User['permissions'])[]) {
             raphaPermissions[moduleKey] = { view: true, add: true, edit: true, delete: true };
           }
          updateData.permissions = raphaPermissions;

        } else { 
          updateData.username = data.username;
          updateData.permissions = data.permissions;
          if (data.password) {
            // @ts-ignore
            updateData.password = data.password;
          }
        }
        await updateDoc(userDocRef, updateData);
        toast({ title: "Usuário atualizado!", description: "Os dados do usuário foram atualizados." });
      } else { 
        if (!data.password) {
           toast({ title: "Erro ao adicionar usuário", description: "Senha é obrigatória para novos usuários.", variant: "destructive" });
           return;
        }
        const newUser: Omit<User, 'id'> = {
          username: data.username,
          // @ts-ignore
          password: data.password, 
          permissions: data.permissions,
          createdAt: now,
          updatedAt: now,
        };
        await addDoc(collection(db, "users"), newUser);
        toast({ title: "Usuário adicionado!", description: "Novo usuário cadastrado com sucesso." });
      }
      setIsFormDialogOpen(false);
      setEditingUser(null);
      fetchUsers();
    } catch (error) {
      console.error("Erro ao salvar usuário:", error);
      toast({
        title: "Erro ao salvar usuário",
        description: `Não foi possível ${editingUser ? 'atualizar' : 'adicionar'} o usuário. Tente novamente.`,
        variant: "destructive",
      });
    }
  };

  return (
    <>
      <PageHeader title="Gerenciar Usuários" description="Adicione, edite ou remova usuários e suas permissões.">
        <Button onClick={handleAddUser} disabled={!db || isLoading}>
          <PlusCircle className="mr-2 h-4 w-4" />
          Adicionar Usuário
        </Button>
      </PageHeader>

       <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 text-center flex items-center justify-center">
              <Loader2 className="mr-2 h-6 w-6 animate-spin" />
              Carregando usuários...
            </div>
          ) : !db ? (
             <div className="p-6 text-center text-destructive-foreground bg-destructive/80 rounded-md">
                Erro: Firestore não configurado. Verifique as variáveis de ambiente e a consola.
            </div>
          ) : users.length === 0 ? (
             <div className="p-6 text-center text-muted-foreground">
                Nenhum usuário cadastrado ainda. Crie o primeiro usuário administrador.
              </div>
          ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome de Usuário</TableHead>
                <TableHead>Permissões Principais</TableHead>
                <TableHead>Criado em</TableHead>
                <TableHead className="text-right w-[120px]">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium flex items-center">
                    <UserCog className="h-4 w-4 mr-2 text-muted-foreground" />
                    {user.username}
                    {user.username === "rapha" && <Badge variant="secondary" className="ml-2 bg-primary/20 text-primary">Admin Master</Badge>}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{getPermissionSummary(user.permissions)}</Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground text-xs">
                    {new Date(user.createdAt).toLocaleDateString('pt-BR')}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleEditUser(user)}
                      aria-label={`Editar usuário ${user.username}`}
                      disabled={!db}
                    >
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openDeleteDialog(user)}
                      className="text-destructive hover:text-destructive"
                      aria-label={`Excluir usuário ${user.username}`}
                      disabled={!db || user.username === "rapha"}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={isFormDialogOpen} onOpenChange={(isOpen) => {
        setIsFormDialogOpen(isOpen);
        if (!isOpen) setEditingUser(null);
      }}>
        <DialogContent className="sm:max-w-2xl md:max-w-3xl bg-card overflow-y-auto max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="font-headline">
              {editingUser ? "Editar Usuário" : "Adicionar Novo Usuário"}
            </DialogTitle>
            <DialogDescription>
              {editingUser
                ? "Atualize os dados e permissões do usuário."
                : "Preencha as informações e defina as permissões do novo usuário."}
            </DialogDescription>
          </DialogHeader>
          <UserForm
            user={editingUser}
            onSubmit={handleSubmitForm}
            onCancel={() => {
              setIsFormDialogOpen(false);
              setEditingUser(null);
            }}
            isEditing={!!editingUser}
          />
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar Exclusão</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir o usuário "{userToDelete?.username}"? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
              setUserToDelete(null);
              setIsDeleteDialogOpen(false);
            }}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteUser}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

    
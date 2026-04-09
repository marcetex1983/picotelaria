
"use client";

import * as React from "react";
import { PlusCircle, Edit2, Trash2, Loader2, Search } from "lucide-react";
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
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input"; 
import { CustomerForm } from "./components/customer-form";
import type { Customer } from "@/lib/types";
import type { CustomerFormData } from "@/lib/schemas";
import { PageHeader } from "@/components/page-header";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, getDocs, addDoc, doc, updateDoc, deleteDoc, query, orderBy } from "firebase/firestore";
import { addSystemLog } from "@/lib/system-log";

export default function CustomersPage() {
  const [customers, setCustomers] = React.useState<Customer[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isDialogOpen, setIsDialogOpen] = React.useState(false);
  const [editingCustomer, setEditingCustomer] = React.useState<Customer | null>(null);
  const [searchTerm, setSearchTerm] = React.useState(""); 
  const { toast } = useToast();
  const [currentUsername, setCurrentUsername] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      const username = localStorage.getItem('picotelaria_username');
      setCurrentUsername(username);
    }
  }, []);

  const fetchCustomers = React.useCallback(async () => {
    if (!db) {
      setIsLoading(false);
      setCustomers([]);
      return;
    }
    setIsLoading(true);
    try {
      const customersCollectionRef = collection(db, "customers");
      const q = query(customersCollectionRef, orderBy("name"));
      const data = await getDocs(q);
      const fetchedCustomers: Customer[] = data.docs.map((doc) => ({
        ...doc.data(),
        id: doc.id,
      } as Customer));
      setCustomers(fetchedCustomers);
    } catch (error) {
      console.error("Erro ao buscar clientes:", error);
      toast({
        title: "Erro ao buscar clientes",
        description: "Não foi possível carregar a lista de clientes. Tente novamente.",
        variant: "destructive",
      });
       setCustomers([]);
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  React.useEffect(() => {
    if (!db) {
      toast({
        title: "Erro de Configuração do Firebase",
        description: "O Firestore não está disponível. Verifique a configuração do seu projeto Firebase e as variáveis de ambiente.",
        variant: "destructive",
      });
      setIsLoading(false);
      setCustomers([]);
      return;
    }
    fetchCustomers();
  }, [fetchCustomers, toast]);


  const handleAddCustomer = () => {
    if (!db) {
      toast({ title: "Erro de Configuração", description: "Firestore não disponível.", variant: "destructive" });
      return;
    }
    setEditingCustomer(null);
    setIsDialogOpen(true);
  };

  const handleEditCustomer = (customer: Customer) => {
     if (!db) {
      toast({ title: "Erro de Configuração", description: "Firestore não disponível.", variant: "destructive" });
      return;
    }
    setEditingCustomer(customer);
    setIsDialogOpen(true);
  };

  const handleDeleteCustomer = async (customerId: string) => {
    if (!db) {
      toast({ title: "Erro de Configuração", description: "Firestore não disponível.", variant: "destructive" });
      return;
    }
    const customerToDelete = customers.find(c => c.id === customerId);
    if (window.confirm(`Tem certeza que deseja excluir o cliente "${customerToDelete?.name || 'este cliente'}"?`)) {
      try {
        const customerDocRef = doc(db, "customers", customerId);
        await deleteDoc(customerDocRef);
        toast({
          title: "Cliente excluído",
          description: "O cliente foi removido com sucesso.",
        });
        await addSystemLog(currentUsername, "Cliente excluído", { customerId, customerName: customerToDelete?.name });
        fetchCustomers();
      } catch (error) {
        console.error("Erro ao excluir cliente:", error);
        toast({
          title: "Erro ao excluir cliente",
          description: "Não foi possível remover o cliente. Tente novamente.",
          variant: "destructive",
        });
        await addSystemLog(currentUsername, "Falha ao excluir cliente", { customerId, customerName: customerToDelete?.name, error: String(error) });
      }
    }
  };

  const handleSubmitForm = async (data: CustomerFormData) => {
    if (!db) {
      toast({ title: "Erro de Configuração", description: "Firestore não disponível.", variant: "destructive" });
      return;
    }
    try {
      const customersCollectionRef = collection(db, "customers");
      if (editingCustomer) {
        const customerDocRef = doc(db, "customers", editingCustomer.id);
        await updateDoc(customerDocRef, data);
        toast({ title: "Cliente atualizado!", description: "Os dados do cliente foram atualizados." });
      } else {
        await addDoc(customersCollectionRef, data);
        toast({ title: "Cliente adicionado!", description: "Novo cliente cadastrado com sucesso." });
      }
      setIsDialogOpen(false);
      setEditingCustomer(null);
      fetchCustomers();
    } catch (error) {
      console.error("Erro ao salvar cliente:", error);
      toast({
        title: "Erro ao salvar cliente",
        description: `Não foi possível ${editingCustomer ? 'atualizar' : 'adicionar'} o cliente. Tente novamente.`,
        variant: "destructive",
      });
    }
  };

  const filteredCustomers = React.useMemo(() => {
    if (!searchTerm) {
      return customers;
    }
    const lowercasedSearchTerm = searchTerm.toLowerCase();
    return customers.filter(customer => {
      const nameMatch = customer.name.toLowerCase().includes(lowercasedSearchTerm);
      const cpfCnpjMatch = customer.cpfCnpj?.toLowerCase().includes(lowercasedSearchTerm) || false;
      return nameMatch || cpfCnpjMatch;
    });
  }, [customers, searchTerm]);

  return (
    <>
      <PageHeader title="Clientes" description="Gerencie seus clientes cadastrados.">
        <Button onClick={handleAddCustomer} disabled={!db || isLoading}>
          <PlusCircle className="mr-2 h-4 w-4" />
          Adicionar Cliente
        </Button>
      </PageHeader>

      <div className="mb-6">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Buscar clientes por nome ou CPF/CNPJ..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-9 max-w-full sm:max-w-md"
            disabled={isLoading}
          />
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-6 text-center flex items-center justify-center">
              <Loader2 className="mr-2 h-6 w-6 animate-spin" />
              Carregando clientes...
            </div>
          ) : !db ? (
             <div className="p-6 text-center text-destructive-foreground bg-destructive/80 rounded-md">
                Erro: Firestore não configurado. Verifique as variáveis de ambiente e a consola.
            </div>
          ) : customers.length === 0 ? (
             <div className="p-6 text-center text-muted-foreground">
                Nenhum cliente cadastrado ainda.
              </div>
          ) : filteredCustomers.length === 0 ? (
             <div className="p-6 text-center text-muted-foreground">
                Nenhum cliente encontrado com o termo "{searchTerm}".
              </div>
          ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nome</TableHead>
                <TableHead>CPF/CNPJ</TableHead>
                <TableHead>Endereço</TableHead>
                <TableHead>Telefone</TableHead>
                <TableHead className="text-right w-[120px]">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredCustomers.map((customer) => (
                <TableRow key={customer.id} className="border-b border-b-[#f04c67]">
                  <TableCell className="font-medium">{customer.name}</TableCell>
                  <TableCell>{customer.cpfCnpj || "-"}</TableCell>
                  <TableCell>{`${customer.address}, ${customer.number}${customer.complemento ? `, ${customer.complemento}` : ''} - ${customer.city}/${customer.state}`}</TableCell>
                  <TableCell>{customer.phone}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleEditCustomer(customer)}
                      aria-label={`Editar ${customer.name}`}
                      disabled={!db}
                    >
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDeleteCustomer(customer.id)}
                      className="text-destructive hover:text-destructive"
                      aria-label={`Excluir ${customer.name}`}
                      disabled={!db}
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

      <Dialog open={isDialogOpen} onOpenChange={(isOpen) => {
        setIsDialogOpen(isOpen);
        if (!isOpen) setEditingCustomer(null);
      }}>
        <DialogContent className="sm:max-w-[425px] md:max-w-lg bg-card overflow-y-auto max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="font-headline">
              {editingCustomer ? "Editar Cliente" : "Adicionar Novo Cliente"}
            </DialogTitle>
            <DialogDescription>
              {editingCustomer
                ? "Atualize os dados do cliente."
                : "Preencha as informações do novo cliente."}
            </DialogDescription>
          </DialogHeader>
          <CustomerForm
            customer={editingCustomer}
            onSubmit={handleSubmitForm}
            onCancel={() => {
              setIsDialogOpen(false);
              setEditingCustomer(null);
            }}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

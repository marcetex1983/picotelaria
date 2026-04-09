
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
import { Input } from "@/components/ui/input";
import { ProductForm } from "./components/product-form";
import type { Product } from "@/lib/types";
import type { ProductFormData } from "@/lib/schemas";
import { PageHeader } from "@/components/page-header";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, getDocs, addDoc, doc, updateDoc, deleteDoc, query, orderBy } from "firebase/firestore";
import { addSystemLog } from "@/lib/system-log";

const formatCurrency = (value?: number) => {
  if (value === undefined || value === null) return "-";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
};

export default function ProductsPage() {
  const [products, setProducts] = React.useState<Product[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isFormDialogOpen, setIsFormDialogOpen] = React.useState(false);
  const [editingProduct, setEditingProduct] = React.useState<Product | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
  const [productToDelete, setProductToDelete] = React.useState<Product | null>(null);
  const [searchTerm, setSearchTerm] = React.useState("");
  const { toast } = useToast();
  const [currentUsername, setCurrentUsername] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      const username = localStorage.getItem('picotelaria_username');
      setCurrentUsername(username);
    }
  }, []);

  const fetchProducts = React.useCallback(async () => {
    if (!db) {
      setIsLoading(false);
      setProducts([]);
      return;
    }
    setIsLoading(true);
    try {
      const productsCollectionRef = collection(db, "products");
      const q = query(productsCollectionRef, orderBy("name"));
      const data = await getDocs(q);
      const fetchedProducts: Product[] = data.docs.map((doc) => ({
        ...doc.data(),
        id: doc.id,
      } as Product));
      setProducts(fetchedProducts);
    } catch (error) {
      console.error("Erro ao buscar produtos:", error);
      toast({
        title: "Erro ao buscar produtos",
        description: "Não foi possível carregar a lista de produtos. Tente novamente.",
        variant: "destructive",
      });
      setProducts([]);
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
      setProducts([]);
      return;
    }
    fetchProducts();
  }, [fetchProducts, toast, db]);

  const handleAddProduct = () => {
    if (!db) {
      toast({ title: "Erro de Configuração", description: "Firestore não disponível.", variant: "destructive" });
      return;
    }
    setEditingProduct(null);
    setIsFormDialogOpen(true);
  };

  const handleEditProduct = (product: Product) => {
    if (!db) {
      toast({ title: "Erro de Configuração", description: "Firestore não disponível.", variant: "destructive" });
      return;
    }
    setEditingProduct(product);
    setIsFormDialogOpen(true);
  };

  const openDeleteDialog = (product: Product) => {
    if (!db) {
      toast({ title: "Erro de Configuração", description: "Firestore não disponível.", variant: "destructive" });
      return;
    }
    setProductToDelete(product);
    setIsDeleteDialogOpen(true);
  };

  const confirmDeleteProduct = async () => {
    if (!db || !productToDelete) {
      toast({ title: "Erro de Configuração", description: "Firestore não disponível ou produto não selecionado.", variant: "destructive" });
      setIsDeleteDialogOpen(false);
      return;
    }
    try {
      const productDocRef = doc(db, "products", productToDelete.id);
      await deleteDoc(productDocRef);
      toast({
        title: "Produto excluído!",
        description: `O produto "${productToDelete.name}" foi removido com sucesso.`,
      });
      await addSystemLog(currentUsername, "Produto excluído", { productId: productToDelete.id, productName: productToDelete.name });
      fetchProducts();
    } catch (error) {
      console.error("Erro ao excluir produto:", error);
      toast({
        title: "Erro ao excluir produto",
        description: "Não foi possível remover o produto. Tente novamente.",
        variant: "destructive",
      });
      await addSystemLog(currentUsername, "Falha ao excluir produto", { productId: productToDelete.id, productName: productToDelete.name, error: String(error) });
    } finally {
      setProductToDelete(null);
      setIsDeleteDialogOpen(false);
    }
  };

  const handleSubmitForm = async (data: ProductFormData) => {
    if (!db) {
      toast({ title: "Erro de Configuração", description: "Firestore não disponível.", variant: "destructive" });
      return;
    }
    try {
      const productsCollectionRef = collection(db, "products");
      if (editingProduct) {
        const productDocRef = doc(db, "products", editingProduct.id);
        await updateDoc(productDocRef, data);
        toast({ title: "Produto atualizado!", description: "Os dados do produto foram atualizados." });
      } else {
        await addDoc(productsCollectionRef, data);
        toast({ title: "Produto adicionado!", description: "Novo produto cadastrado com sucesso." });
      }
      setIsFormDialogOpen(false);
      setEditingProduct(null);
      fetchProducts();
    } catch (error) {
      console.error("Erro ao salvar produto:", error);
      toast({
        title: "Erro ao salvar produto",
        description: `Não foi possível ${editingProduct ? 'atualizar' : 'adicionar'} o produto. Tente novamente.`,
        variant: "destructive",
      });
    }
  };

  const filteredProducts = React.useMemo(() => {
    if (!searchTerm) {
      return products;
    }
    const lowercasedSearchTerm = searchTerm.toLowerCase();
    return products.filter(product => {
      const nameMatch = product.name.toLowerCase().includes(lowercasedSearchTerm);
      const codeMatch = product.code.toLowerCase().includes(lowercasedSearchTerm);
      return nameMatch || codeMatch;
    });
  }, [products, searchTerm]);

  return (
    <>
      <PageHeader title="Produtos" description="Gerencie seu catálogo de produtos.">
        <Button onClick={handleAddProduct} disabled={!db || isLoading}>
          <PlusCircle className="mr-2 h-4 w-4" />
          Adicionar Produto
        </Button>
      </PageHeader>

      <div className="mb-6">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Buscar produtos por nome ou código..."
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
              Carregando produtos...
            </div>
          ) : !db ? (
             <div className="p-6 text-center text-destructive-foreground bg-destructive/80 rounded-md">
                Erro: Firestore não configurado. Verifique as variáveis de ambiente e a consola.
            </div>
          ) : products.length === 0 ? (
             <div className="p-6 text-center text-muted-foreground">
                Nenhum produto cadastrado ainda.
              </div>
          ) : filteredProducts.length === 0 ? (
             <div className="p-6 text-center text-muted-foreground">
                Nenhum produto encontrado com o termo "{searchTerm}".
              </div>
          ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[120px]">Código</TableHead>
                <TableHead>Nome</TableHead>
                <TableHead>Preço</TableHead>
                <TableHead>Descrição</TableHead>
                <TableHead className="text-right w-[120px]">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredProducts.map((product) => (
                <TableRow key={product.id}>
                  <TableCell className="font-mono">{product.code}</TableCell>
                  <TableCell className="font-medium">{product.name}</TableCell>
                  <TableCell>{formatCurrency(product.price)}</TableCell>
                  <TableCell className="text-muted-foreground truncate max-w-xs">{product.description || "-"}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleEditProduct(product)}
                      aria-label={`Editar ${product.name}`}
                      disabled={!db}
                    >
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openDeleteDialog(product)}
                      className="text-destructive hover:text-destructive"
                      aria-label={`Excluir ${product.name}`}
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

      <Dialog open={isFormDialogOpen} onOpenChange={(isOpen) => {
        setIsFormDialogOpen(isOpen);
        if (!isOpen) setEditingProduct(null);
      }}>
        <DialogContent className="sm:max-w-[425px] md:max-w-lg bg-card overflow-y-auto max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="font-headline">
              {editingProduct ? "Editar Produto" : "Adicionar Novo Produto"}
            </DialogTitle>
            <DialogDescription>
              {editingProduct
                ? "Atualize os dados do produto."
                : "Preencha as informações do novo produto."}
            </DialogDescription>
          </DialogHeader>
          <ProductForm
            product={editingProduct}
            onSubmit={handleSubmitForm}
            onCancel={() => {
              setIsFormDialogOpen(false);
              setEditingProduct(null);
            }}
          />
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar Exclusão</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir o produto "{productToDelete?.name}"? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
              setProductToDelete(null);
              setIsDeleteDialogOpen(false);
            }}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteProduct}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}


"use client"; 

import Link from 'next/link';
import * as React from 'react'; 
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Users, Package, ArrowRight, ShoppingCart, StickyNote, DollarSign, UserCog, Download, Upload, Loader2, Truck, AlertCircle, DatabaseZap, AppWindow, History, FileSpreadsheet, Trophy } from 'lucide-react';
import { db } from '@/lib/firebase'; 
import { collection, getDocs, writeBatch, doc, query, where } from 'firebase/firestore'; 
import { useToast } from '@/hooks/use-toast'; 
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

const COLLECTIONS_TO_BACKUP = ["customers", "products", "sales", "notes", "users", "deliveries", "system_logs"] as const;
type CollectionName = typeof COLLECTIONS_TO_BACKUP[number];

interface BackupData {
  customers?: any[];
  products?: any[];
  sales?: any[];
  notes?: any[];
  users?: any[];
  deliveries?: any[];
  system_logs?: any[];
  [key: string]: any[] | undefined; 
}


export default function DashboardPage() {
  const { toast } = useToast();
  const [isBackingUp, setIsBackingUp] = React.useState(false);
  const [isImporting, setIsImporting] = React.useState(false);
  const [isExportingExcel, setIsExportingExcel] = React.useState(false);
  const [showImportConfirm, setShowImportConfirm] = React.useState(false);
  const [backupFile, setBackupFile] = React.useState<File | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const [pendingDeliveriesCount, setPendingDeliveriesCount] = React.useState(0);
  const [pendingPaymentsCount, setPendingPaymentsCount] = React.useState(0);
  const [isLoadingSalesStats, setIsLoadingSalesStats] = React.useState(true);


  React.useEffect(() => {
    if (!db) {
      setIsLoadingSalesStats(false);
      setPendingDeliveriesCount(0);
      setPendingPaymentsCount(0);
      return;
    }

    const fetchSalesStats = async () => {
      setIsLoadingSalesStats(true);
      try {
        const salesCollectionRef = collection(db, "sales");

        const deliveriesQuery = query(salesCollectionRef, where("isDelivered", "==", false));
        const deliveriesSnapshot = await getDocs(deliveriesQuery);
        setPendingDeliveriesCount(deliveriesSnapshot.size);

        const paymentsQuery = query(salesCollectionRef, where("isPaid", "==", false));
        const paymentsSnapshot = await getDocs(paymentsQuery);
        setPendingPaymentsCount(paymentsSnapshot.size);

      } catch (error) {
        console.error("Erro ao buscar estatísticas de vendas:", error);
        toast({
          title: "Erro ao carregar estatísticas",
          description: "Não foi possível buscar os dados de vendas pendentes.",
          variant: "destructive",
        });
        setPendingDeliveriesCount(0);
        setPendingPaymentsCount(0);
      } finally {
        setIsLoadingSalesStats(false);
      }
    };

    fetchSalesStats();
  }, [toast]);

  const handleBackup = async () => {
    if (!db) {
      toast({ title: "Erro de Backup", description: "Firestore não disponível.", variant: "destructive" });
      return;
    }
    setIsBackingUp(true);
    toast({ title: "Iniciando Backup", description: "Coletando dados de todas as coleções..." });

    const backupData: BackupData = {};

    try {
      for (const collectionName of COLLECTIONS_TO_BACKUP) {
        const collectionRef = collection(db, collectionName);
        const snapshot = await getDocs(collectionRef);
        backupData[collectionName] = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      }

      const jsonString = JSON.stringify(backupData, null, 2);
      const blob = new Blob([jsonString], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const timestamp = new Date().toISOString().replace(/[:.T]/g, "-").slice(0,-5); 
      a.download = `picotelaria_backup_${timestamp}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      toast({ title: "Backup Concluído", description: "Todos os dados foram exportados com sucesso." });
    } catch (error) {
      console.error("Erro durante o backup:", error);
      toast({ title: "Erro de Backup", description: "Não foi possível concluir o backup. Verifique o console.", variant: "destructive" });
    } finally {
      setIsBackingUp(false);
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files[0]) {
      const file = event.target.files[0];
      if (file.type === "application/json") {
        setBackupFile(file);
        setShowImportConfirm(true); 
      } else {
        toast({ title: "Arquivo Inválido", description: "Por favor, selecione um arquivo .json.", variant: "destructive" });
        setBackupFile(null);
      }
    }
    if (fileInputRef.current) {
        fileInputRef.current.value = "";
    }
  };

  const confirmImport = async () => {
    if (!db || !backupFile) {
      toast({ title: "Erro de Importação", description: "Firestore não disponível ou arquivo não selecionado.", variant: "destructive" });
      setShowImportConfirm(false);
      return;
    }

    setIsImporting(true);
    setShowImportConfirm(false);
    toast({ title: "Iniciando Importação", description: "Por favor, aguarde. Isso pode levar alguns minutos..." });

    try {
      const fileReader = new FileReader();
      fileReader.onload = async (e) => {
        try {
          const content = e.target?.result;
          if (typeof content !== 'string') {
            throw new Error("Falha ao ler o conteúdo do arquivo.");
          }
          const dataToImport = JSON.parse(content) as BackupData;

          for (const collectionName of COLLECTIONS_TO_BACKUP) {
            if (!dataToImport.hasOwnProperty(collectionName)) {
                console.warn(`Coleção ${collectionName} não encontrada no arquivo de backup. Pulando.`);
                continue;
            }

            const collectionRef = collection(db, collectionName);

            toast({ title: `Limpando coleção: ${collectionName}`, description: "Removendo dados antigos..." });
            const existingDocsSnapshot = await getDocs(collectionRef);
            let deleteBatch = writeBatch(db);
            let deleteCount = 0;
            for (const docSnapshot of existingDocsSnapshot.docs) {
                deleteBatch.delete(doc(db, collectionName, docSnapshot.id));
                deleteCount++;
                if (deleteCount % 499 === 0) { 
                    await deleteBatch.commit();
                    deleteBatch = writeBatch(db);
                }
            }
            if(deleteCount > 0 && deleteCount % 499 !== 0) await deleteBatch.commit(); 
            

            const itemsToImport = dataToImport[collectionName];
            if (itemsToImport && Array.isArray(itemsToImport)) {
              toast({ title: `Importando para: ${collectionName}`, description: `Adicionando ${itemsToImport.length} registros...` });
              let addBatch = writeBatch(db);
              let addCount = 0;
              for (const item of itemsToImport) {
                const { id, ...itemData } = item; 
                const docRef = id ? doc(collectionRef, id) : doc(collectionRef); // Use existing ID if present
                addBatch.set(docRef, itemData); 
                addCount++;
                 if (addCount % 499 === 0) {
                    await addBatch.commit();
                    addBatch = writeBatch(db);
                }
              };
              if(addCount > 0 && addCount % 499 !== 0) await addBatch.commit(); 
            }
          }
          toast({ title: "Importação Concluída", description: "Todos os dados do backup foram importados com sucesso!" });
        } catch (parseError) {
          console.error("Erro ao processar arquivo de backup:", parseError);
          toast({ title: "Erro de Importação", description: "Formato de arquivo de backup inválido ou corrompido.", variant: "destructive" });
        } finally {
          setIsImporting(false);
          setBackupFile(null);
        }
      };
      fileReader.onerror = () => {
        console.error("Erro ao ler o arquivo:", fileReader.error);
        toast({ title: "Erro de Leitura", description: "Não foi possível ler o arquivo selecionado.", variant: "destructive" });
        setIsImporting(false);
        setBackupFile(null);
      };
      fileReader.readAsText(backupFile);

    } catch (error) { 
      console.error("Erro durante a importação:", error);
      toast({ title: "Erro de Importação", description: "Ocorreu um erro inesperado. Verifique o console.", variant: "destructive" });
      setIsImporting(false);
      setBackupFile(null);
    }
  };

  const handleExportToExcel = async () => {
    if (!db) {
      toast({ title: "Erro de Exportação", description: "Firestore não disponível.", variant: "destructive" });
      return;
    }
    setIsExportingExcel(true);
    toast({ title: "Iniciando Exportação para Excel", description: "Coletando todos os dados. Isso pode levar um momento..." });

    try {
      const XLSX = await import('xlsx');
      const wb = XLSX.utils.book_new();
      const timestamp = new Date().toISOString().replace(/[:.T]/g, "-").slice(0, -5);
      const filename = `picotelaria_relatorio_completo_${timestamp}.xlsx`;

      const collectionNameMapping: Record<CollectionName, string> = {
        customers: "Clientes",
        products: "Produtos",
        sales: "Vendas",
        notes: "Anotações",
        users: "Usuários",
        deliveries: "Entregas",
        system_logs: "Logs do Sistema"
      };

      for (const collectionName of COLLECTIONS_TO_BACKUP) {
        const collectionRef = collection(db, collectionName);
        const snapshot = await getDocs(collectionRef);
        
        let dataToExport = snapshot.docs.map(doc => {
            const data = doc.data();
            const cleanedData: {[key: string]: any} = { id: doc.id, ...data };
            
            Object.keys(cleanedData).forEach(key => {
                if (cleanedData[key] && typeof cleanedData[key].toDate === 'function') {
                    cleanedData[key] = cleanedData[key].toDate().toISOString();
                }
            });

            if (collectionName === 'sales' && cleanedData.items && Array.isArray(cleanedData.items)) {
                cleanedData.items = JSON.stringify(cleanedData.items);
            }
             if (collectionName === 'users' && cleanedData.permissions) {
                cleanedData.permissions = JSON.stringify(cleanedData.permissions);
            }
            if (collectionName === 'system_logs' && cleanedData.details) {
                cleanedData.details = JSON.stringify(cleanedData.details);
            }
            if (cleanedData.password) {
                delete cleanedData.password;
            }
            delete cleanedData.serverTimestamp;

            return cleanedData;
        });
        
        const ws = XLSX.utils.json_to_sheet(dataToExport);
        const sheetName = collectionNameMapping[collectionName] || (collectionName.charAt(0).toUpperCase() + collectionName.slice(1).replace(/_/g, ' '));
        XLSX.utils.book_append_sheet(wb, ws, sheetName);
      }

      XLSX.writeFile(wb, filename);

      toast({ title: "Exportação Concluída", description: `O arquivo ${filename} foi baixado.` });

    } catch (error) {
      console.error("Erro durante a exportação para Excel:", error);
      toast({ title: "Erro de Exportação", description: "Não foi possível gerar o arquivo Excel. Verifique o console.", variant: "destructive" });
    } finally {
      setIsExportingExcel(false);
    }
  };


  return (
    <div className="flex flex-col gap-8">
      <header className="text-center">
        <h1 className="text-3xl font-headline font-bold tracking-tight text-foreground flex items-center justify-center">
          <AppWindow className="mr-3 h-8 w-8 text-primary" />
          Picotelaria APP
        </h1>
        <p className="text-muted-foreground">
          Bem-vindo ao painel de administração.
        </p>
      </header>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card className="shadow-lg shadow-primary/30 transition-shadow duration-300">
          <CardHeader className="pb-1">
            <Users className="h-6 w-6 text-primary mb-1" />
            <CardTitle className="text-lg font-headline">Clientes</CardTitle>
            <CardDescription className="text-xs">
              Cadastre, visualize e gerencie as informações dos seus clientes.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild className="w-full">
              <Link href="/customers">
                Gerenciar Clientes
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="shadow-lg shadow-primary/30 transition-shadow duration-300">
          <CardHeader className="pb-1">
            <Package className="h-6 w-6 text-primary mb-1" />
            <CardTitle className="text-lg font-headline">Produtos</CardTitle>
            <CardDescription className="text-xs">
              Adicione novos produtos, atualize estoques e organize seu catálogo.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild className="w-full">
              <Link href="/products">
                Gerenciar Produtos
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="shadow-lg shadow-primary/30 transition-shadow duration-300 relative">
          <CardHeader className="pb-1">
            <div className="flex items-center gap-2">
                <ShoppingCart className="h-6 w-6 text-primary mb-1" />
                <Link href="/ranking" title="Ver Ranking de Vendas">
                    <Trophy className="h-6 w-6 text-amber-500 hover:text-amber-400 transition-colors mb-1" />
                </Link>
            </div>
            <CardTitle className="text-lg font-headline">Vender</CardTitle>
            <CardDescription className="text-xs">
              Registre novas vendas selecionando clientes, produtos e data de entrega.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild className="w-full">
              <Link href="/sales">
                Realizar Venda
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="shadow-lg shadow-primary/30 transition-shadow duration-300 relative">
          <CardHeader className="pb-1">
             {!isLoadingSalesStats && pendingDeliveriesCount > 0 && (
              <div className="absolute top-2 right-2 flex items-center gap-1 bg-destructive text-destructive-foreground text-xs px-2 py-0.5 rounded-full shadow">
                <Truck className="h-3 w-3" />
                <span>{pendingDeliveriesCount}</span>
              </div>
            )}
            {isLoadingSalesStats && (
                 <div className="absolute top-2 right-2 flex items-center gap-1 text-xs px-1.5 py-0.5 rounded-full">
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                 </div>
            )}
            <Truck className="h-6 w-6 text-primary mb-1" />
            <CardTitle className="text-lg font-headline">Entregas</CardTitle>
            <CardDescription className="text-xs">
              Gerencie o status das entregas pendentes e confirme as realizadas.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild className="w-full">
              <Link href="/deliveries">
                Gerenciar Entregas
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
        
        <Card className="shadow-lg shadow-primary/30 transition-shadow duration-300 relative">
          <CardHeader className="pb-1">
            {!isLoadingSalesStats && pendingPaymentsCount > 0 && (
              <div className="absolute top-2 right-2 flex items-center gap-1 bg-destructive text-destructive-foreground text-xs px-2 py-0.5 rounded-full shadow">
                <AlertCircle className="h-3 w-3" /> 
                <span>{pendingPaymentsCount}</span>
              </div>
            )}
             {isLoadingSalesStats && (
                 <div className="absolute top-2 right-2 flex items-center gap-1 text-xs px-1.5 py-0.5 rounded-full">
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                 </div>
            )}
            <DollarSign className="h-6 w-6 text-primary mb-1" />
            <CardTitle className="text-lg font-headline">Financeiro</CardTitle>
            <CardDescription className="text-xs">
              Acompanhe o status de pagamento das vendas.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild className="w-full">
              <Link href="/financial">
                Ver Financeiro
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="shadow-lg shadow-primary/30 transition-shadow duration-300">
          <CardHeader className="pb-1">
            <StickyNote className="h-6 w-6 text-primary mb-1" />
            <CardTitle className="text-lg font-headline">Anotações</CardTitle>
            <CardDescription className="text-xs">
              Crie, edite e organize suas anotações importantes.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild className="w-full">
              <Link href="/notes">
                Gerenciar Anotações
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>


        <Card className="shadow-lg shadow-primary/30 transition-shadow duration-300">
          <CardHeader className="pb-1">
            <UserCog className="h-6 w-6 text-primary mb-1" />
            <CardTitle className="text-lg font-headline">Usuários</CardTitle>
            <CardDescription className="text-xs">
              Crie e gerencie usuários e suas permissões de acesso ao sistema.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild className="w-full">
              <Link href="/users">
                Gerenciar Usuários
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>

        <Card className="shadow-lg shadow-primary/30 transition-shadow duration-300">
          <CardHeader className="pb-1">
             <DatabaseZap className="h-6 w-6 text-primary mb-1" />
            <CardTitle className="text-lg font-headline">Backup e Restauração</CardTitle>
            <CardDescription className="text-xs">
              Exporte ou importe dados do aplicativo.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 pt-2">
            <Button onClick={handleBackup} disabled={isBackingUp || isImporting || isExportingExcel || !db} className="w-full">
              {isBackingUp ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Download className="mr-2 h-4 w-4" />}
              {isBackingUp ? "Realizando Backup..." : "Fazer Backup"}
            </Button>

            <Button onClick={() => fileInputRef.current?.click()} disabled={isImporting || isBackingUp || isExportingExcel || !db} className="w-full">
              {isImporting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
              {isImporting ? "Importando..." : "Importar de Backup"}
            </Button>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileSelect}
              accept=".json"
              className="hidden"
            />
          </CardContent>
           <CardFooter className="pt-2">
            <p className="text-xs text-muted-foreground text-center w-full">
              <span className="font-bold text-destructive">Atenção:</span> Importar substitui dados.
            </p>
          </CardFooter>
        </Card>

        <Card className="shadow-lg shadow-primary/30 transition-shadow duration-300">
          <CardHeader className="pb-1">
            <History className="h-6 w-6 text-primary mb-1" />
            <CardTitle className="text-lg font-headline">Log do Sistema</CardTitle>
            <CardDescription className="text-xs">
              Visualize o histórico de ações ou exporte tudo para Excel.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col sm:flex-row gap-2 pt-4">
            <Button asChild className="w-full" disabled={!db || isBackingUp || isImporting || isExportingExcel}>
              <Link href="/system-logs" className="flex items-center">
                <History className="mr-2 h-4 w-4" />
                Ver Logs
              </Link>
            </Button>
            <Button onClick={handleExportToExcel} className="w-full" disabled={!db || isBackingUp || isImporting || isExportingExcel}>
              {isExportingExcel ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileSpreadsheet className="mr-2 h-4 w-4" />}
              {isExportingExcel ? "Exportando..." : "Exportar Excel"}
            </Button>
          </CardContent>
        </Card>

      </div>


      <AlertDialog open={showImportConfirm} onOpenChange={(isOpen) => {
          setShowImportConfirm(isOpen);
          if (!isOpen) setBackupFile(null); 
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar Importação de Dados</AlertDialogTitle>
            <AlertDialogDescription>
              Você está prestes a importar dados do arquivo <span className="font-semibold">{backupFile?.name}</span>.
              Esta ação <span className="font-bold text-destructive">SUBSTITUIRÁ TODOS OS DADOS EXISTENTES</span> nas coleções afetadas.
              <br /><br />
              Tem certeza que deseja continuar? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => { setBackupFile(null); setShowImportConfirm(false); }} disabled={isImporting}>
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction onClick={confirmImport} disabled={isImporting} className="bg-destructive hover:bg-destructive/90 text-destructive-foreground">
              {isImporting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Sim, substituir e importar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    </div>
  );
}

    
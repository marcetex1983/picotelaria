
"use client";

import * as React from "react";
import { format, parseISO, isValid } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Loader2, ListChecks, CalendarDays, User, AlertTriangle } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, getDocs, query, orderBy, limit } from "firebase/firestore";
import type { SystemLog } from "@/lib/types";

const MAX_LOGS_TO_DISPLAY = 200; // Limit initial display to prevent performance issues

export default function SystemLogsPage() {
  const [logs, setLogs] = React.useState<SystemLog[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const { toast } = useToast();

  const fetchSystemLogs = React.useCallback(async () => {
    if (!db) {
      setIsLoading(false);
      setLogs([]);
      return;
    }
    setIsLoading(true);
    try {
      const logsCollectionRef = collection(db, "system_logs");
      // Order by serverTimestamp if available, otherwise by client-side timestamp
      // Firestore automatically uses serverTimestamp for ordering if it's present from serverTimestamp()
      const q = query(logsCollectionRef, orderBy("serverTimestamp", "desc"), limit(MAX_LOGS_TO_DISPLAY));
      const data = await getDocs(q);
      const fetchedLogs: SystemLog[] = data.docs.map((doc) => {
        const docData = doc.data();
        return {
          ...docData,
          id: doc.id,
          // Ensure timestamp is a string from serverTimestamp or fallback to client-side one
          timestamp: docData.serverTimestamp?.toDate?.().toISOString() || docData.timestamp,
        } as SystemLog;
      });
      setLogs(fetchedLogs);
    } catch (error: any) {
      console.error("Erro ao buscar logs do sistema:", error);
      if (error.message && error.message.toLowerCase().includes("query requires an index")) {
         toast({
            title: "Índice do Banco de Dados Necessário",
            description: "A consulta de logs requer um índice no Firestore. Por favor, verifique o console do navegador (F12) para o link de criação do índice e crie-o no Firebase console para 'system_logs' ordenado por 'serverTimestamp' descendente.",
            variant: "destructive",
            duration: 15000
         });
      } else {
        toast({
            title: "Erro ao buscar logs",
            description: "Não foi possível carregar os logs do sistema. Tente novamente.",
            variant: "destructive",
        });
      }
      setLogs([]);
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
      setLogs([]);
      return;
    }
    fetchSystemLogs();
  }, [fetchSystemLogs, toast, db]);

  const formatTimestamp = (isoString: string) => {
    if (!isoString || !isValid(parseISO(isoString))) {
      return "Data inválida";
    }
    return format(parseISO(isoString), "dd/MM/yyyy HH:mm:ss", { locale: ptBR });
  };

  return (
    <>
      <PageHeader
        title="Log do Sistema"
        description={`Exibindo os últimos ${MAX_LOGS_TO_DISPLAY} eventos registrados.`}
      />

      <Card className="shadow-md">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center flex items-center justify-center">
              <Loader2 className="mr-2 h-8 w-8 animate-spin" />
              Carregando logs...
            </div>
          ) : !db ? (
            <div className="p-6 text-center text-destructive-foreground bg-destructive/80 rounded-md m-4">
              <AlertTriangle className="inline-block mr-2 h-5 w-5" />
              Erro: Firestore não configurado. Verifique as variáveis de ambiente e a consola.
            </div>
          ) : logs.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <ListChecks className="mx-auto h-12 w-12 mb-4 text-gray-400" />
              Nenhum log do sistema encontrado.
            </div>
          ) : (
            <ScrollArea className="h-[calc(100vh-250px)]"> {/* Adjust height as needed */}
              <Table>
                <TableHeader className="sticky top-0 bg-card z-10">
                  <TableRow>
                    <TableHead className="w-[200px]">
                      <CalendarDays className="inline-block mr-1.5 h-4 w-4 text-muted-foreground" />
                      Data/Hora
                    </TableHead>
                    <TableHead className="w-[150px]">
                      <User className="inline-block mr-1.5 h-4 w-4 text-muted-foreground" />
                      Usuário
                    </TableHead>
                    <TableHead>Ação</TableHead>
                    <TableHead className="w-[300px]">Detalhes</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="text-xs font-mono whitespace-nowrap">
                        {formatTimestamp(log.timestamp)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={log.username === 'Sistema' ? 'secondary' : 'outline'}>
                          {log.username}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm">{log.action}</TableCell>
                      <TableCell className="text-xs text-muted-foreground overflow-hidden max-w-xs">
                        {log.details ? (
                          <pre className="whitespace-pre-wrap break-all">{JSON.stringify(log.details, null, 2)}</pre>
                        ) : (
                          "-"
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
       {logs.length >= MAX_LOGS_TO_DISPLAY && !isLoading && (
        <p className="text-xs text-muted-foreground text-center mt-4">
          Apenas os últimos {MAX_LOGS_TO_DISPLAY} logs são exibidos. Para logs mais antigos, consulte o backup ou o banco de dados diretamente.
        </p>
      )}
    </>
  );
}

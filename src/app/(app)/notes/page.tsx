
"use client";

import * as React from "react";
import { PlusCircle, Edit2, Trash2, Pin, PinOff, Loader2, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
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
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NoteForm } from "./components/note-form";
import type { Note } from "@/lib/types";
import type { NoteFormData } from "@/lib/schemas";
import { PageHeader } from "@/components/page-header";
import { useToast } from "@/hooks/use-toast";
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { db } from "@/lib/firebase";
import { collection, getDocs, addDoc, doc, updateDoc, deleteDoc, query, orderBy } from "firebase/firestore";
import { addSystemLog } from "@/lib/system-log";

export default function NotesPage() {
  const [notes, setNotes] = React.useState<Note[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isFormDialogOpen, setIsFormDialogOpen] = React.useState(false);
  const [editingNote, setEditingNote] = React.useState<Note | null>(null);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = React.useState(false);
  const [noteToDelete, setNoteToDelete] = React.useState<Note | null>(null);
  const [searchTerm, setSearchTerm] = React.useState("");
  const { toast } = useToast();
  const [currentUsername, setCurrentUsername] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      const username = localStorage.getItem('picotelaria_username');
      setCurrentUsername(username);
    }
  }, []);

  const fetchNotes = React.useCallback(async () => {
    if (!db) {
      setIsLoading(false);
      setNotes([]);
      return;
    }
    setIsLoading(true);
    try {
      const notesCollectionRef = collection(db, "notes");
      const q = query(notesCollectionRef, orderBy("isPinned", "desc"), orderBy("updatedAt", "desc"));
      const data = await getDocs(q);
      const fetchedNotes: Note[] = data.docs.map((doc) => ({
        ...doc.data(),
        id: doc.id,
      } as Note));
      setNotes(fetchedNotes);
    } catch (error) {
      console.error("Erro ao buscar notas:", error);
      toast({
        title: "Erro ao buscar notas",
        description: "Não foi possível carregar a lista de notas. Tente novamente.",
        variant: "destructive",
      });
      setNotes([]);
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
      setNotes([]);
      return;
    }
    fetchNotes();
  }, [fetchNotes, toast, db]);

  const handleAddNote = () => {
    if (!db) {
      toast({ title: "Erro de Configuração", description: "Firestore não disponível.", variant: "destructive" });
      return;
    }
    setEditingNote(null);
    setIsFormDialogOpen(true);
  };

  const handleEditNote = (note: Note) => {
    if (!db) {
      toast({ title: "Erro de Configuração", description: "Firestore não disponível.", variant: "destructive" });
      return;
    }
    setEditingNote(note);
    setIsFormDialogOpen(true);
  };

  const handlePinNote = async (noteToToggle: Note) => {
    if (!db) {
      toast({ title: "Erro de Configuração", description: "Firestore não disponível.", variant: "destructive" });
      return;
    }
    const newPinnedState = !noteToToggle.isPinned;
    try {
      const noteDocRef = doc(db, "notes", noteToToggle.id);
      await updateDoc(noteDocRef, { 
        isPinned: newPinnedState,
        updatedAt: new Date().toISOString() 
      });
      toast({
        title: newPinnedState ? "Nota Fixada" : "Nota Desfixada",
        description: `A nota "${noteToToggle.title}" foi ${newPinnedState ? "fixada" : "desfixada com sucesso."}`,
      });
      fetchNotes();
    } catch (error) {
      console.error("Erro ao fixar/desfixar nota:", error);
      toast({
        title: "Erro ao atualizar nota",
        description: "Não foi possível atualizar o status de fixação da nota.",
        variant: "destructive",
      });
    }
  };

  const openDeleteDialog = (note: Note) => {
    if (!db) {
      toast({ title: "Erro de Configuração", description: "Firestore não disponível.", variant: "destructive" });
      return;
    }
    setNoteToDelete(note);
    setIsDeleteDialogOpen(true);
  };

  const confirmDeleteNote = async () => {
    if (!db || !noteToDelete) {
      toast({ title: "Erro de Configuração", description: "Firestore não disponível ou nota não selecionada.", variant: "destructive" });
      setIsDeleteDialogOpen(false);
      return;
    }
    try {
      const noteDocRef = doc(db, "notes", noteToDelete.id);
      await deleteDoc(noteDocRef);
      toast({
        title: "Nota excluída!",
        description: `A nota "${noteToDelete.title}" foi removida com sucesso.`,
      });
      await addSystemLog(currentUsername, "Nota excluída", { noteId: noteToDelete.id, noteTitle: noteToDelete.title });
      fetchNotes();
    } catch (error) {
      console.error("Erro ao excluir nota:", error);
      toast({
        title: "Erro ao excluir nota",
        description: "Não foi possível remover a nota. Tente novamente.",
        variant: "destructive",
      });
      await addSystemLog(currentUsername, "Falha ao excluir nota", { noteId: noteToDelete.id, noteTitle: noteToDelete.title, error: String(error) });
    } finally {
      setNoteToDelete(null);
      setIsDeleteDialogOpen(false);
    }
  };

  const handleSubmitForm = async (data: NoteFormData) => {
    if (!db) {
      toast({ title: "Erro de Configuração", description: "Firestore não disponível.", variant: "destructive" });
      return;
    }
    const now = new Date().toISOString();
    const noteDataToSave = {
        title: data.title,
        description: data.description || "", 
    };

    try {
      const notesCollectionRef = collection(db, "notes");
      if (editingNote) {
        const noteDocRef = doc(db, "notes", editingNote.id);
        await updateDoc(noteDocRef, { 
            ...noteDataToSave,
            updatedAt: now 
        });
        toast({ title: "Nota atualizada!", description: "A nota foi atualizada com sucesso." });
      } else {
        const newNoteData: Omit<Note, 'id'> = {
          ...noteDataToSave,
          isPinned: false,
          createdAt: now,
          updatedAt: now,
        };
        await addDoc(notesCollectionRef, newNoteData);
        toast({ title: "Nota adicionada!", description: "Nova nota criada com sucesso." });
      }
      setIsFormDialogOpen(false);
      setEditingNote(null);
      fetchNotes();
    } catch (error) {
      console.error("Erro ao salvar nota:", error);
      toast({
        title: "Erro ao salvar nota",
        description: `Não foi possível ${editingNote ? 'atualizar' : 'adicionar'} a nota. Tente novamente.`,
        variant: "destructive",
      });
    }
  };

  const filteredNotes = React.useMemo(() => {
    if (!searchTerm) {
      return notes;
    }
    const lowercasedSearchTerm = searchTerm.toLowerCase();
    return notes.filter(note => {
      const titleMatch = note.title.toLowerCase().includes(lowercasedSearchTerm);
      const descriptionMatch = note.description?.toLowerCase().includes(lowercasedSearchTerm) || false;
      return titleMatch || descriptionMatch;
    });
  }, [notes, searchTerm]);

  return (
    <>
      <PageHeader title="Minhas Notas" description="Gerencie suas anotações e lembretes.">
        <Button onClick={handleAddNote} disabled={!db || isLoading}>
          <PlusCircle className="mr-2 h-4 w-4" />
          Adicionar Nota
        </Button>
      </PageHeader>

      <div className="mb-6">
        <Input
          type="text"
          placeholder="Buscar notas por título ou conteúdo..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="max-w-full sm:max-w-md"
          disabled={isLoading}
        />
      </div>

      {isLoading ? (
        <div className="p-6 text-center flex items-center justify-center">
          <Loader2 className="mr-2 h-6 w-6 animate-spin" />
          Carregando notas...
        </div>
      ) : !db ? (
         <Card>
            <CardContent className="p-6 text-center text-destructive-foreground bg-destructive/80 rounded-md">
                Erro: Firestore não configurado. Verifique as variáveis de ambiente e a consola.
            </CardContent>
        </Card>
      ) : notes.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center text-muted-foreground">
            Nenhuma nota cadastrada ainda. Crie sua primeira nota!
          </CardContent>
        </Card>
      ) : filteredNotes.length === 0 ? (
         <Card>
          <CardContent className="p-6 text-center text-muted-foreground">
            Nenhuma nota encontrada com o termo "{searchTerm}".
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredNotes.map((note) => (
            <Card key={note.id} className={`flex flex-col ${note.isPinned ? "border-primary border-2 shadow-lg shadow-primary/30" : "shadow-md"}`}>
              <CardHeader>
                <div className="flex justify-between items-start">
                  <CardTitle className="font-headline text-lg mb-1">{note.title}</CardTitle>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handlePinNote(note)}
                    aria-label={note.isPinned ? "Desfixar nota" : "Fixar nota"}
                    className={note.isPinned ? "text-primary" : "text-muted-foreground"}
                    disabled={!db}
                  >
                    {note.isPinned ? <PinOff className="h-5 w-5" /> : <Pin className="h-5 w-5" />}
                  </Button>
                </div>
                <CardDescription className="text-xs text-muted-foreground">
                  Última atualização: {format(new Date(note.updatedAt), "dd/MM/yyyy 'às' HH:mm", { locale: ptBR })}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex-grow">
                <p className="text-sm whitespace-pre-wrap break-words">
                  {note.description || <span className="italic text-muted-foreground">Sem descrição.</span>}
                </p>
              </CardContent>
              <CardFooter className="flex justify-end gap-2 pt-4">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleEditNote(note)}
                  aria-label={`Editar nota ${note.title}`}
                  disabled={!db}
                >
                  <Edit2 className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => openDeleteDialog(note)}
                  className="text-destructive hover:text-destructive"
                  aria-label={`Excluir nota ${note.title}`}
                  disabled={!db}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={isFormDialogOpen} onOpenChange={(isOpen) => {
        setIsFormDialogOpen(isOpen);
        if(!isOpen) setEditingNote(null);
      }}>
        <DialogContent className="sm:max-w-lg bg-card">
          <DialogHeader>
            <DialogTitle className="font-headline">
              {editingNote ? "Editar Nota" : "Adicionar Nova Nota"}
            </DialogTitle>
            <DialogDescription>
              {editingNote
                ? "Atualize os detalhes da sua nota."
                : "Preencha as informações da nova nota."}
            </DialogDescription>
          </DialogHeader>
          <NoteForm
            note={editingNote}
            onSubmit={handleSubmitForm}
            onCancel={() => {
              setIsFormDialogOpen(false);
              setEditingNote(null);
            }}
          />
        </DialogContent>
      </Dialog>

      <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar Exclusão</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir a nota "{noteToDelete?.title}"? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => {
              setNoteToDelete(null);
              setIsDeleteDialogOpen(false);
            }}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeleteNote}>
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

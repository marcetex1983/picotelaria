
import { z } from 'zod';
import { APP_MODULES } from './types';

export const customerSchema = z.object({
  name: z.string().min(2, { message: "Nome deve ter pelo menos 2 caracteres." }),
  docType: z.enum(['cpf', 'cnpj', 'none']).default('none'),
  cpfCnpj: z.string().optional(),
  address: z.string().min(3, { message: "Endereço deve ter pelo menos 3 caracteres." }),
  number: z.string().min(1, { message: "Número é obrigatório." }),
  complemento: z.string().optional(),
  city: z.string().min(3, { message: "Cidade deve ter pelo menos 3 caracteres." }),
  state: z.string().length(2, { message: "Estado deve ter 2 caracteres (ex: SP)." }),
  cep: z.string().min(8, { message: "CEP deve ter pelo menos 8 dígitos." }),
  phone: z.string().min(8, { message: "Telefone deve ter pelo menos 8 caracteres." })
    .regex(/^[0-9\\s()+-]*$/, { message: "Formato de telefone inválido." }),
}).superRefine((data, ctx) => {
    const { docType, cpfCnpj } = data;
    
    if (!cpfCnpj) {
        // If cpfCnpj is empty/undefined, it's valid. No further checks needed.
        return;
    }
    
    // If we have a cpfCnpj, we must have a valid docType
    if (docType === 'none' || !docType) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Selecione o tipo (CPF ou CNPJ) para o documento informado.",
            path: ['docType'],
        });
        return;
    }
    
    const justNumbers = cpfCnpj.replace(/\D/g, '');

    if (docType === 'cpf' && justNumbers.length !== 11) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'CPF deve ter 11 dígitos.',
            path: ['cpfCnpj'],
        });
    }

    if (docType === 'cnpj' && justNumbers.length !== 14) {
        ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'CNPJ deve ter 14 dígitos.',
            path: ['cpfCnpj'],
        });
    }
});


export type CustomerFormData = z.infer<typeof customerSchema>;

export const productSchema = z.object({
  code: z.string().min(1, { message: "Código é obrigatório." }),
  name: z.string().min(2, { message: "Nome do produto deve ter pelo menos 2 caracteres." }),
  description: z.string().max(500, {message: "Descrição não pode exceder 500 caracteres."}).optional().default(''),
  price: z.preprocess(
    (val) => (val === "" || val === undefined || val === null) ? undefined : parseFloat(String(val)),
    z.number({invalid_type_error: "Preço deve ser um número."}).positive({ message: "Preço deve ser um número positivo." }).optional()
  ),
});

export type ProductFormData = z.infer<typeof productSchema>;

export const saleItemSchema = z.object({
  productId: z.string().min(1, "Produto é obrigatório."),
  quantity: z.preprocess(
    (val) => parseInt(String(val), 10),
    z.number().min(1, "Quantidade deve ser pelo menos 1.")
  ),
  unitPrice: z.number().positive("Preço unitário deve ser positivo."),
});

export type SaleItemFormData = z.infer<typeof saleItemSchema>;

export const saleSchema = z.object({
  customerId: z.string({required_error: "Cliente é obrigatório."}).min(1, "Cliente é obrigatório."),
  items: z.array(saleItemSchema).min(1, "A venda deve ter pelo menos um item."),
  description: z.string().max(500, {message: "Descrição não pode exceder 500 caracteres."}).optional().default(''),
  deliveryDate: z.date({ required_error: "Data de entrega é obrigatória." }),
});

export type SaleFormData = z.infer<typeof saleSchema>;


export const noteSchema = z.object({
  title: z.string().min(1, { message: "Título é obrigatório." }).max(100, { message: "Título não pode exceder 100 caracteres."}),
  description: z.string().max(1000, {message: "Descrição não pode exceder 1000 caracteres."}).optional(),
});

export type NoteFormData = z.infer<typeof noteSchema>;

// Esquemas para Gerenciamento de Usuários
export const userActionPermissionsSchema = z.object({
  view: z.boolean().default(false),
  add: z.boolean().default(false),
  edit: z.boolean().default(false),
  delete: z.boolean().default(false),
});

const modulePermissionsEntries = APP_MODULES.map(moduleName => [
  moduleName,
  userActionPermissionsSchema,
]);
export const appModulePermissionsSchema = z.object(Object.fromEntries(modulePermissionsEntries));


export const userSchema = z.object({
  username: z.string().min(3, { message: "Nome de usuário deve ter pelo menos 3 caracteres." }).max(50, { message: "Nome de usuário não pode exceder 50 caracteres."}),
  password: z.string().min(6, { message: "Senha deve ter pelo menos 6 caracteres." }).optional(),
  confirmPassword: z.string().min(6, {message: "Confirmação de senha deve ter pelo menos 6 caracteres."}).optional(),
  permissions: appModulePermissionsSchema,
}).refine(data => {
  if (data.password) {
    return data.password === data.confirmPassword;
  }
  return true;
}, {
  message: "As senhas não correspondem.",
  path: ["confirmPassword"],
});

export type UserFormData = z.infer<typeof userSchema>;

    
'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Progress } from '@/components/ui/progress';
import { Input } from '@/components/ui/input';
import {
  Loader2,
  ArrowLeft,
  User,
  Phone,
  Mail,
  MapPin,
  FileText,
  Calendar,
  DollarSign,
  AlertTriangle,
  CheckCircle,
  XCircle,
  MessageSquarePlus,
  Shield,
  Scale,
  Clock,
  HelpCircle,
  ListChecks,
  Paperclip,
  Brain,
  Plus,
  X,
} from 'lucide-react';
import type { IntakeLead, IntakeMessage, IntakeSummary, LeadStatus } from '@/types/intake';
import { CASE_TYPE_LABELS, type CaseType } from '@/types/intake';

export default function CaseDetailPage() {
  const params = useParams();
  const router = useRouter();
  const caseId = params.id as string;

  const [lead, setLead] = useState<IntakeLead | null>(null);
  const [messages, setMessages] = useState<IntakeMessage[]>([]);
  const [summary, setSummary] = useState<IntakeSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Action state
  const [actionLoading, setActionLoading] = useState(false);
  const [notes, setNotes] = useState('');
  const [questions, setQuestions] = useState<string[]>(['']);
  const [customMessage, setCustomMessage] = useState('');
  const [showMoreDataForm, setShowMoreDataForm] = useState(false);
  const [actionResult, setActionResult] = useState<string | null>(null);

  useEffect(() => {
    if (!caseId) return;

    const fetchData = async () => {
      try {
        const response = await fetch(`/api/panel/cases/${caseId}`);
        if (response.status === 401) {
          router.push('/panel/login');
          return;
        }
        const data = await response.json();
        if (!response.ok) throw new Error(data.error);

        setLead(data.lead);
        setMessages(data.messages);
        setSummary(data.summary);
      } catch (err: any) {
        setError(err.message || 'Error al cargar el caso.');
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [caseId, router]);

  const handleAction = async (action: 'accept' | 'reject' | 'more_data') => {
    if (action === 'more_data') {
      const validQuestions = questions.filter((q) => q.trim());
      if (validQuestions.length === 0) {
        alert('Debe agregar al menos una pregunta.');
        return;
      }
    }

    setActionLoading(true);
    setActionResult(null);

    try {
      const response = await fetch(`/api/panel/cases/${caseId}/action`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          notes,
          questions: questions.filter((q) => q.trim()),
          customMessage: customMessage || undefined,
        }),
      });

      const data = await response.json();
      if (!response.ok) throw new Error(data.error);

      setActionResult(data.message);

      // Actualizar estado local
      if (lead) {
        const statusMap: Record<string, LeadStatus> = {
          accept: 'accepted',
          reject: 'rejected',
          more_data: 'more_data',
        };
        setLead({ ...lead, status: statusMap[action] });
      }
    } catch (err: any) {
      alert(err.message || 'Error al procesar la acción.');
    } finally {
      setActionLoading(false);
    }
  };

  const addQuestion = () => {
    if (questions.length < 10) {
      setQuestions([...questions, '']);
    }
  };

  const removeQuestion = (index: number) => {
    setQuestions(questions.filter((_, i) => i !== index));
  };

  const updateQuestion = (index: number, value: string) => {
    const updated = [...questions];
    updated[index] = value;
    setQuestions(updated);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin mr-2" />
        <p>Cargando caso...</p>
      </div>
    );
  }

  if (error || !lead) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-destructive">{error || 'Caso no encontrado.'}</p>
      </div>
    );
  }

  const canTakeAction = lead.status === 'pending_review' || lead.status === 'more_data';

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="border-b bg-card">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/panel/casos">
              <ArrowLeft size={16} className="mr-2" />
              Volver a casos
            </Link>
          </Button>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* Title */}
        <div className="flex items-start justify-between mb-6">
          <div>
            <h1 className="font-headline text-2xl font-bold">
              {lead.caseProfile.personalData.fullName || 'Cliente sin nombre'}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">
              Caso #{caseId.slice(0, 8)} - Creado el{' '}
              {new Date(lead.createdAt).toLocaleDateString('es-AR', { dateStyle: 'long' })}
            </p>
          </div>
          <Badge
            variant={
              lead.status === 'accepted'
                ? 'default'
                : lead.status === 'rejected'
                ? 'destructive'
                : 'secondary'
            }
            className="text-sm px-3 py-1"
          >
            {lead.status === 'intake' && 'En curso'}
            {lead.status === 'pending_review' && 'Pendiente de revisión'}
            {lead.status === 'more_data' && 'Pidiendo más datos'}
            {lead.status === 'accepted' && 'Aceptado'}
            {lead.status === 'rejected' && 'Rechazado'}
          </Badge>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Main content */}
          <div className="lg:col-span-2 space-y-6">
            <Tabs defaultValue={summary ? 'summary' : 'chat'}>
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="summary">
                  <Brain className="mr-2 h-4 w-4" />
                  Resumen IA
                </TabsTrigger>
                <TabsTrigger value="chat">
                  <MessageSquarePlus className="mr-2 h-4 w-4" />
                  Chat completo
                </TabsTrigger>
                <TabsTrigger value="files">
                  <Paperclip className="mr-2 h-4 w-4" />
                  Archivos ({lead.files.length})
                </TabsTrigger>
              </TabsList>

              {/* Summary tab */}
              <TabsContent value="summary" className="mt-4 space-y-4">
                {summary ? (
                  <>
                    {/* Recommendation */}
                    <Card
                      className={
                        summary.recommendation.decision === 'aceptar'
                          ? 'border-green-200 bg-green-50'
                          : summary.recommendation.decision === 'rechazar'
                          ? 'border-red-200 bg-red-50'
                          : 'border-amber-200 bg-amber-50'
                      }
                    >
                      <CardContent className="pt-4">
                        <div className="flex items-center gap-2 mb-2">
                          <Brain className="w-5 h-5" />
                          <span className="font-semibold">Recomendación IA:</span>
                          <Badge
                            variant={
                              summary.recommendation.decision === 'aceptar'
                                ? 'default'
                                : summary.recommendation.decision === 'rechazar'
                                ? 'destructive'
                                : 'secondary'
                            }
                          >
                            {summary.recommendation.decision.toUpperCase()}
                          </Badge>
                        </div>
                        <p className="text-sm">{summary.recommendation.justification}</p>
                        <p className="text-xs text-muted-foreground mt-2 italic">
                          Esta recomendación es preliminar y no vinculante. La decisión final corresponde al abogado.
                        </p>
                      </CardContent>
                    </Card>

                    {/* Case classification */}
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                          <Scale className="w-4 h-4" />
                          Clasificación del caso
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Tipo:</span>
                          <span className="font-medium">{summary.caseClassification.type}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Sub-tipo:</span>
                          <span className="font-medium">{summary.caseClassification.subType}</span>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Facts */}
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                          <Calendar className="w-4 h-4" />
                          Hechos (cronológico)
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ul className="space-y-2">
                          {summary.facts.map((fact, i) => (
                            <li key={i} className="text-sm flex gap-2">
                              <span className="text-muted-foreground font-mono text-xs whitespace-nowrap mt-0.5">
                                {fact.date}
                              </span>
                              <span>{fact.description}</span>
                            </li>
                          ))}
                        </ul>
                      </CardContent>
                    </Card>

                    {/* Claim */}
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                          <DollarSign className="w-4 h-4" />
                          Reclamo / Pretensión
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="text-sm space-y-2">
                        <p>{summary.claim}</p>
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Monto estimado:</span>
                          <span className="font-medium">{summary.estimatedAmount}</span>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Documentation */}
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                          <FileText className="w-4 h-4" />
                          Documentación / Prueba
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="text-sm space-y-3">
                        <div>
                          <p className="font-medium text-green-700 mb-1">Disponible:</p>
                          <ul className="space-y-1">
                            {summary.documentation.available.map((doc, i) => (
                              <li key={i} className="flex items-center gap-2">
                                <CheckCircle className="w-3 h-3 text-green-600" />
                                {doc}
                              </li>
                            ))}
                            {summary.documentation.available.length === 0 && (
                              <li className="text-muted-foreground italic">Ninguna mencionada</li>
                            )}
                          </ul>
                        </div>
                        <div>
                          <p className="font-medium text-amber-700 mb-1">Faltante:</p>
                          <ul className="space-y-1">
                            {summary.documentation.missing.map((doc, i) => (
                              <li key={i} className="flex items-center gap-2">
                                <AlertTriangle className="w-3 h-3 text-amber-600" />
                                {doc}
                              </li>
                            ))}
                            {summary.documentation.missing.length === 0 && (
                              <li className="text-muted-foreground italic">Sin documentación faltante detectada</li>
                            )}
                          </ul>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Urgency */}
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                          <Clock className="w-4 h-4" />
                          Urgencia
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="text-sm">
                        <div className="flex items-center gap-2">
                          {summary.urgency.isUrgent ? (
                            <Badge variant="destructive">URGENTE</Badge>
                          ) : (
                            <Badge variant="outline">No urgente</Badge>
                          )}
                          <span>{summary.urgency.reason}</span>
                        </div>
                      </CardContent>
                    </Card>

                    {/* Risks */}
                    {summary.risks.length > 0 && (
                      <Card>
                        <CardHeader className="pb-3">
                          <CardTitle className="text-base flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4 text-amber-600" />
                            Riesgos ({summary.risks.length})
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <ul className="space-y-2">
                            {summary.risks.map((risk, i) => (
                              <li key={i} className="text-sm flex items-start gap-2">
                                <span className="text-amber-600 mt-1">•</span>
                                {risk}
                              </li>
                            ))}
                          </ul>
                        </CardContent>
                      </Card>
                    )}

                    {/* Pending questions */}
                    {summary.pendingQuestions.length > 0 && (
                      <Card>
                        <CardHeader className="pb-3">
                          <CardTitle className="text-base flex items-center gap-2">
                            <HelpCircle className="w-4 h-4" />
                            Preguntas pendientes ({summary.pendingQuestions.length})
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <ul className="space-y-2">
                            {summary.pendingQuestions.map((q, i) => (
                              <li key={i} className="text-sm flex items-start gap-2">
                                <span className="font-mono text-muted-foreground">{i + 1}.</span>
                                {q}
                              </li>
                            ))}
                          </ul>
                        </CardContent>
                      </Card>
                    )}

                    {/* Next steps */}
                    <Card>
                      <CardHeader className="pb-3">
                        <CardTitle className="text-base flex items-center gap-2">
                          <ListChecks className="w-4 h-4" />
                          Próximos pasos propuestos
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <ol className="space-y-2">
                          {summary.nextSteps.map((step, i) => (
                            <li key={i} className="text-sm flex items-start gap-2">
                              <span className="bg-primary text-primary-foreground rounded-full w-5 h-5 flex items-center justify-center flex-shrink-0 text-xs">
                                {i + 1}
                              </span>
                              {step}
                            </li>
                          ))}
                        </ol>
                      </CardContent>
                    </Card>
                  </>
                ) : (
                  <Card>
                    <CardContent className="py-12 text-center text-muted-foreground">
                      <Brain className="w-12 h-12 mx-auto mb-3 opacity-30" />
                      <p>El resumen aún no fue generado.</p>
                      <p className="text-sm mt-1">
                        Se genera automáticamente cuando el intake alcanza 80% de completitud.
                      </p>
                    </CardContent>
                  </Card>
                )}
              </TabsContent>

              {/* Chat tab */}
              <TabsContent value="chat" className="mt-4">
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Conversación completa</CardTitle>
                    <CardDescription>
                      {messages.length} mensajes
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <ScrollArea className="h-[500px] pr-4">
                      <div className="space-y-4">
                        {messages
                          .filter((m) => m.role !== 'system')
                          .map((msg) => (
                            <div
                              key={msg.id}
                              className={`flex ${
                                msg.role === 'user' ? 'justify-end' : 'justify-start'
                              }`}
                            >
                              <div
                                className={`max-w-[80%] rounded-lg px-4 py-3 text-sm ${
                                  msg.role === 'user'
                                    ? 'bg-primary text-primary-foreground'
                                    : 'bg-muted'
                                }`}
                              >
                                <div className="whitespace-pre-wrap">{msg.content}</div>
                                <div
                                  className={`text-[10px] mt-1 opacity-60 ${
                                    msg.role === 'user' ? 'text-right' : ''
                                  }`}
                                >
                                  {new Date(msg.timestamp).toLocaleString('es-AR', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                    day: '2-digit',
                                    month: '2-digit',
                                  })}
                                </div>
                              </div>
                            </div>
                          ))}
                        {messages.filter((m) => m.role !== 'system').length === 0 && (
                          <p className="text-center text-muted-foreground py-8">
                            No hay mensajes aún.
                          </p>
                        )}
                      </div>
                    </ScrollArea>
                  </CardContent>
                </Card>
              </TabsContent>

              {/* Files tab */}
              <TabsContent value="files" className="mt-4">
                <Card>
                  <CardContent className="pt-4">
                    {lead.files.length > 0 ? (
                      <ul className="space-y-3">
                        {lead.files.map((file, i) => (
                          <li key={i} className="flex items-center justify-between p-3 border rounded-lg">
                            <div className="flex items-center gap-3">
                              <FileText className="w-5 h-5 text-muted-foreground" />
                              <div>
                                <p className="text-sm font-medium">{file.name}</p>
                                <p className="text-xs text-muted-foreground">
                                  {file.type} - {(file.size / 1024).toFixed(0)} KB
                                </p>
                              </div>
                            </div>
                            <Button variant="outline" size="sm" asChild>
                              <a href={file.url} target="_blank" rel="noopener noreferrer">
                                Ver
                              </a>
                            </Button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-center text-muted-foreground py-8">
                        No se adjuntaron archivos.
                      </p>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Client info */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <User className="w-4 h-4" />
                  Datos del cliente
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center gap-2">
                  <User size={14} className="text-muted-foreground" />
                  <span>{lead.caseProfile.personalData.fullName || 'No proporcionado'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Shield size={14} className="text-muted-foreground" />
                  <span>DNI: {lead.caseProfile.personalData.dni || 'No proporcionado'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone size={14} className="text-muted-foreground" />
                  <span>{lead.caseProfile.personalData.phone || 'No proporcionado'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Mail size={14} className="text-muted-foreground" />
                  <span>{lead.caseProfile.personalData.email || 'No proporcionado'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin size={14} className="text-muted-foreground" />
                  <span>
                    {lead.caseProfile.personalData.city || 'No proporcionado'}
                    {lead.caseProfile.personalData.province
                      ? `, ${lead.caseProfile.personalData.province}`
                      : ''}
                  </span>
                </div>
              </CardContent>
            </Card>

            {/* Completeness */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-base">Completitud del intake</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <Progress value={lead.completeness} />
                  <p className="text-sm text-center font-medium">{lead.completeness}%</p>
                </div>
              </CardContent>
            </Card>

            {/* Actions */}
            {canTakeAction && (
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Acciones</CardTitle>
                  <CardDescription>Decida sobre este caso</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {actionResult && (
                    <div className="bg-green-50 border border-green-200 rounded-md p-3 text-sm text-green-800">
                      <CheckCircle className="w-4 h-4 inline mr-2" />
                      {actionResult}
                    </div>
                  )}

                  <div className="space-y-2">
                    <label className="text-sm font-medium">Nota privada del abogado</label>
                    <Textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Notas internas (no visible para el cliente)..."
                      rows={3}
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium">
                      Mensaje personalizado al cliente (opcional)
                    </label>
                    <Textarea
                      value={customMessage}
                      onChange={(e) => setCustomMessage(e.target.value)}
                      placeholder="Dejar vacío para usar el mensaje estándar..."
                      rows={2}
                    />
                  </div>

                  <div className="flex gap-2">
                    <Button
                      className="flex-1 bg-green-600 hover:bg-green-700"
                      onClick={() => handleAction('accept')}
                      disabled={actionLoading}
                    >
                      {actionLoading ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <>
                          <CheckCircle className="mr-2 h-4 w-4" />
                          Aceptar
                        </>
                      )}
                    </Button>
                    <Button
                      variant="destructive"
                      className="flex-1"
                      onClick={() => handleAction('reject')}
                      disabled={actionLoading}
                    >
                      <XCircle className="mr-2 h-4 w-4" />
                      Rechazar
                    </Button>
                  </div>

                  <Separator />

                  {!showMoreDataForm ? (
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => setShowMoreDataForm(true)}
                    >
                      <MessageSquarePlus className="mr-2 h-4 w-4" />
                      Pedir más datos
                    </Button>
                  ) : (
                    <div className="space-y-3 border rounded-lg p-3">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium">Preguntas para el cliente</p>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          onClick={() => setShowMoreDataForm(false)}
                        >
                          <X size={14} />
                        </Button>
                      </div>
                      {questions.map((q, i) => (
                        <div key={i} className="flex gap-2">
                          <Input
                            value={q}
                            onChange={(e) => updateQuestion(i, e.target.value)}
                            placeholder={`Pregunta ${i + 1}...`}
                            className="flex-1"
                          />
                          {questions.length > 1 && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-10 w-10 flex-shrink-0"
                              onClick={() => removeQuestion(i)}
                            >
                              <X size={14} />
                            </Button>
                          )}
                        </div>
                      ))}
                      {questions.length < 10 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={addQuestion}
                          className="w-full"
                        >
                          <Plus size={14} className="mr-2" />
                          Agregar pregunta
                        </Button>
                      )}
                      <Button
                        className="w-full"
                        onClick={() => handleAction('more_data')}
                        disabled={actionLoading || questions.every((q) => !q.trim())}
                      >
                        {actionLoading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <>
                            <MessageSquarePlus className="mr-2 h-4 w-4" />
                            Enviar preguntas
                          </>
                        )}
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Decision result */}
            {!canTakeAction && lead.status !== 'intake' && (
              <Card>
                <CardContent className="pt-4 text-center">
                  {lead.status === 'accepted' && (
                    <div className="text-green-700">
                      <CheckCircle className="w-8 h-8 mx-auto mb-2" />
                      <p className="font-medium">Caso aceptado</p>
                    </div>
                  )}
                  {lead.status === 'rejected' && (
                    <div className="text-red-700">
                      <XCircle className="w-8 h-8 mx-auto mb-2" />
                      <p className="font-medium">Caso rechazado</p>
                    </div>
                  )}
                  {lead.lawyerNotes && (
                    <p className="text-sm text-muted-foreground mt-3 italic">
                      Nota: {lead.lawyerNotes}
                    </p>
                  )}
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

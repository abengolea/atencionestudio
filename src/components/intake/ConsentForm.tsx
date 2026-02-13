'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Shield, Scale, AlertTriangle } from 'lucide-react';

type ConsentFormProps = {
  onConsent: () => void;
  isLoading: boolean;
};

export function ConsentForm({ onConsent, isLoading }: ConsentFormProps) {
  const [accepted, setAccepted] = useState(false);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="max-w-lg w-full">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center">
            <Scale className="w-8 h-8 text-primary" />
          </div>
          <CardTitle className="font-headline text-2xl">
            Consulta Legal Pre-evaluación
          </CardTitle>
          <CardDescription className="text-base mt-2">
            Bienvenido/a al sistema de atención automatizada de nuestro estudio
            jurídico. Un asistente le guiará para recopilar la información
            necesaria sobre su caso.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="rounded-lg bg-amber-50 border border-amber-200 p-4 flex gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-amber-800">
              <p className="font-semibold mb-1">Aviso importante</p>
              <p>
                Esta conversación es una <strong>pre-evaluación automatizada</strong>{' '}
                y <strong>no constituye asesoramiento legal</strong>. Toda la
                información será revisada por un abogado matriculado quien
                determinará los pasos a seguir.
              </p>
            </div>
          </div>

          <div className="rounded-lg bg-blue-50 border border-blue-200 p-4 flex gap-3">
            <Shield className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-blue-800">
              <p className="font-semibold mb-1">Protección de datos</p>
              <p>
                Sus datos personales serán tratados de forma confidencial y
                utilizados exclusivamente para la evaluación de su caso, conforme
                a la Ley 25.326 de Protección de Datos Personales.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 pt-2">
            <Checkbox
              id="consent"
              checked={accepted}
              onCheckedChange={(checked) => setAccepted(checked === true)}
              className="mt-1"
            />
            <label htmlFor="consent" className="text-sm cursor-pointer leading-relaxed">
              Autorizo el tratamiento de mis datos personales para la evaluación
              de mi caso legal. Entiendo que esta conversación es una
              pre-evaluación y no constituye asesoramiento legal definitivo.
            </label>
          </div>

          <Button
            onClick={onConsent}
            disabled={!accepted || isLoading}
            className="w-full h-12 text-base"
          >
            {isLoading ? 'Iniciando...' : 'Comenzar consulta'}
          </Button>

          <p className="text-[11px] text-muted-foreground text-center">
            Al continuar, acepta nuestros términos de uso y política de
            privacidad. Puede interrumpir la conversación en cualquier momento.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

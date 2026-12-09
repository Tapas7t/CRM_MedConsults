import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, getApiError } from '../../lib/api';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { FormField } from '../../components/ui/FormField';
import { Checkbox } from '../../components/ui/Checkbox';
import type { LeadSource, Lead, ApiSuccessResponse } from '../../types';

export interface NewLeadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (lead: Lead) => void;
}

export function NewLeadModal({ isOpen, onClose, onSuccess }: NewLeadModalProps) {
  const queryClient = useQueryClient();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [interest, setInterest] = useState('');
  const [source, setSource] = useState<LeadSource>('phone');
  const [whatsappConsent, setWhatsappConsent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (!isOpen) {
      setName('');
      setPhone('');
      setEmail('');
      setInterest('');
      setSource('phone');
      setWhatsappConsent(false);
      setFormError(null);
    }
  }

  const createLeadMutation = useMutation({
    mutationFn: async () => {
      setFormError(null);
      if (!name.trim()) throw new Error('Lead name is required.');
      if (!phone.trim() || phone.trim().length < 10) throw new Error('Valid 10-digit phone number is required.');

      const payload: Record<string, unknown> = {
        name: name.trim(),
        phone: phone.trim(),
        source,
      };

      if (email.trim()) payload.email = email.trim();
      if (interest.trim()) payload.interest = interest.trim();

      const res = await api.post<ApiSuccessResponse<{ lead: Lead }>>('/leads', payload);
      return res.data.data.lead;
    },
    onSuccess: (lead) => {
      queryClient.invalidateQueries({ queryKey: ['leads'] });
      queryClient.invalidateQueries({ queryKey: ['leads-board'] });
      queryClient.invalidateQueries({ queryKey: ['reports-summary'] });
      if (onSuccess) onSuccess(lead);
      onClose();
    },
    onError: (err: unknown) => {
      const apiErr = getApiError(err);
      setFormError(apiErr.message);
    },
  });

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add New Lead"
      description="Record patient enquiry, interest, and intake channel for follow-up tracking."
      size="md"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          createLeadMutation.mutate();
        }}
        className="flex flex-col gap-4 py-2"
      >
        {formError && (
          <div className="p-3 rounded-xl bg-error-container/20 border border-error/30 text-error text-xs flex items-center gap-2">
            <span className="material-symbols-outlined text-base">error</span>
            <span>{formError}</span>
          </div>
        )}

        <FormField label="Full Name" htmlFor="lead-name" required>
          <Input
            id="lead-name"
            placeholder="e.g. Rahul Verma"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />
        </FormField>

        <FormField label="Phone Number (10 Digits)" htmlFor="lead-phone" required>
          <Input
            id="lead-phone"
            placeholder="9820199887"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            maxLength={15}
            required
          />
        </FormField>

        <FormField label="Email Address (Optional)" htmlFor="lead-email">
          <Input
            id="lead-email"
            type="email"
            placeholder="rahul.verma@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </FormField>

        <FormField label="Source / Channel" htmlFor="lead-source" required>
          <Select
            id="lead-source"
            value={source}
            onChange={(e) => setSource(e.target.value as LeadSource)}
          >
            <option value="phone">Phone Call Inquiry</option>
            <option value="walk_in">Reception Desk Walk-In</option>
            <option value="website">Website Contact Form</option>
            <option value="referral">Doctor / Patient Referral</option>
          </Select>
        </FormField>

        <FormField label="Consultation Interest / Specialty" htmlFor="lead-interest">
          <Input
            id="lead-interest"
            placeholder="e.g. Cardiology preventive checkup, joint pain consultation"
            value={interest}
            onChange={(e) => setInterest(e.target.value)}
          />
        </FormField>

        {/* WhatsApp Consent Checkbox (Records Consent Only) */}
        <div className="p-3 rounded-xl bg-teal-50/50 border border-teal-100 flex flex-col gap-1">
          <Checkbox
            id="lead-whatsapp-consent"
            checked={whatsappConsent}
            onChange={(e) => setWhatsappConsent(e.target.checked)}
            label="Patient agreed to WhatsApp updates"
          />
          <p className="text-[11px] text-on-surface-variant pl-6 leading-relaxed">
            Consent is recorded for clinic records. No automated WhatsApp messages are sent.
          </p>
        </div>

        <div className="flex items-center justify-end gap-3 pt-3 border-t border-teal-100/60">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            isLoading={createLeadMutation.isPending}
            disabled={!name.trim() || !phone.trim()}
          >
            Save Lead
          </Button>
        </div>
      </form>
    </Modal>
  );
}

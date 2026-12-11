import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { Send } from 'lucide-react';
import api, { errorMessage } from '../../api/client';
import { enquirySchema } from './enquirySchema';

const tomorrow = () => {
  const d = new Date(Date.now() + 86400000);
  return d.toISOString().slice(0, 10);
};

export default function EnquiryForm({ flat, onDone }) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(enquirySchema), mode: 'onTouched' });

  const onSubmit = async (values) => {
    try {
      await api.post('/enquiries', {
        ...values,
        flat_id: flat?.id || null,
        preferred_visit_date: values.preferred_visit_date || null,
      });
      toast.success('Enquiry sent! Our team will contact you shortly.');
      reset();
      onDone?.();
    } catch (e) {
      toast.error(errorMessage(e, 'Could not send enquiry'));
    }
  };

  const field = (name, label, props = {}) => (
    <div>
      <label className="label" htmlFor={`enq-${name}`}>
        {label}
      </label>
      <input
        id={`enq-${name}`}
        className="input"
        aria-invalid={!!errors[name]}
        aria-describedby={errors[name] ? `enq-${name}-err` : undefined}
        {...register(name)}
        {...props}
      />
      {errors[name] && (
        <p id={`enq-${name}-err`} className="mt-1 text-xs text-red-300" role="alert">
          {errors[name].message}
        </p>
      )}
    </div>
  );

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {flat && (
        <p className="rounded-xl bg-navy-900 px-3 py-2 text-sm text-slate-300">
          Enquiring about <span className="font-semibold text-gold">{flat.flat_number}</span>
          {flat.society_name ? ` · ${flat.society_name}, ${flat.building_name}` : ''}
        </p>
      )}
      {field('name', 'Full name', { autoComplete: 'name', placeholder: 'Your name' })}
      <div className="grid gap-4 sm:grid-cols-2">
        {field('phone', 'Mobile', {
          autoComplete: 'tel',
          inputMode: 'tel',
          placeholder: '98765 43210',
        })}
        {field('email', 'Email', {
          type: 'email',
          autoComplete: 'email',
          placeholder: 'you@example.com',
        })}
      </div>
      {field('preferred_visit_date', 'Preferred site visit', { type: 'date', min: tomorrow() })}
      <div>
        <label className="label" htmlFor="enq-message">
          Message (optional)
        </label>
        <textarea
          id="enq-message"
          rows={3}
          className="input"
          {...register('message')}
          placeholder="Anything we should know?"
        />
      </div>
      <button type="submit" className="btn-gold w-full" disabled={isSubmitting}>
        <Send size={16} aria-hidden /> {isSubmitting ? 'Sending…' : 'Send enquiry'}
      </button>
    </form>
  );
}

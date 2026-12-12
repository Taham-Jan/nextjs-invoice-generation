export interface TemplateTheme {
  primaryColor: string;
  accentColor: string;
  fontFamily: string;
}

export const TEMPLATE_FONT_FAMILIES = ["Manrope, Arial, Helvetica, sans-serif"] as const;

export const DEFAULT_TEMPLATE_THEME: TemplateTheme = {
  primaryColor: "#047857",
  accentColor: "#d97706",
  fontFamily: "Manrope, Arial, Helvetica, sans-serif",
};

export const DEFAULT_INVOICE_TEMPLATE = `<!doctype html>
<html>
<body class="invoice-document" style="margin: 0; padding: 0; font-family: {{theme.fontFamily}}; font-variant-numeric: lining-nums tabular-nums; color: #0f172a; background-color: #ffffff;">
  <div style="padding: 32px; max-width: 800px; margin: 0 auto;">
    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse; margin-bottom: 24px;">
      <tr>
        <td style="vertical-align: top; width: 60%;">
          <div style="font-size: 22px; font-weight: bold; color: {{theme.primaryColor}};">{{seller.name}}</div>
          <div style="font-size: 12px; color: #475569; margin-top: 6px; line-height: 1.5;">{{seller.address}}</div>
          {{#if seller.email}}<div style="font-size: 12px; color: #475569;">{{seller.email}}</div>{{/if}}
          {{#if seller.phone}}<div style="font-size: 12px; color: #475569;">{{seller.phone}}</div>{{/if}}
        </td>
        <td style="vertical-align: top; text-align: right; width: 40%;">
          <div class="invoice-title" style="font-size: 34px; font-weight: 400; letter-spacing: -0.025em; line-height: 1; color: {{theme.primaryColor}};">INVOICE</div>
          <div class="invoice-number" style="font-size: 13px; font-weight: 500; color: #475569; margin-top: 10px;">{{invoice.number}}</div>
          <div style="font-size: 13px; color: #475569;">Date: {{invoice.date}}</div>
          {{#if invoice.dueDate}}<div style="font-size: 13px; color: #475569;">Due: {{invoice.dueDate}}</div>{{/if}}
        </td>
      </tr>
    </table>

    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse; margin-bottom: 20px;">
      <tr>
        <td style="vertical-align: top; width: 50%; padding: 12px; background-color: #f8fafc; border-radius: 8px;">
          <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #64748b; margin-bottom: 6px;">Bill to</div>
          <div style="font-size: 15px; font-weight: bold;">{{customer.name}}</div>
          <div style="font-size: 12px; color: #475569; margin-top: 4px; line-height: 1.5;">{{customer.address}}</div>
          {{#if customer.email}}<div style="font-size: 12px; color: #475569;">{{customer.email}}</div>{{/if}}
          {{#if customer.phone}}<div style="font-size: 12px; color: #475569;">{{customer.phone}}</div>{{/if}}
        </td>
        <td style="width: 12px;"></td>
        <td style="vertical-align: top; width: 50%; padding: 12px; background-color: #f8fafc; border-radius: 8px;">
          <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #64748b; margin-bottom: 6px;">Tax details</div>
          {{#if customer.taxId}}<div style="font-size: 12px; color: #475569;">{{seller.taxIdLabel}}: {{customer.taxId}}</div>{{/if}}
          {{#if customer.secondaryId}}<div style="font-size: 12px; color: #475569;">{{seller.secondaryIdLabel}}: {{customer.secondaryId}}</div>{{/if}}
          {{#if seller.taxId}}<div style="font-size: 12px; color: #475569;">{{seller.taxIdLabel}}: {{seller.taxId}}</div>{{/if}}
        </td>
      </tr>
    </table>

    <table class="invoice-items" width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse; margin-bottom: 16px;">
      <thead>
        <tr style="background-color: {{theme.primaryColor}}; color: #ffffff;">
          <th style="text-align: left; padding: 10px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px;">Sr</th>
          <th style="text-align: left; padding: 10px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px;">Description</th>
          <th style="text-align: right; padding: 10px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px;">Qty</th>
          <th style="text-align: right; padding: 10px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px;">Rate</th>
          <th style="text-align: right; padding: 10px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px;">{{tax.shortLabel}}</th>
          <th style="text-align: right; padding: 10px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.5px;">Amount</th>
        </tr>
      </thead>
      <tbody>
        {{#items}}
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 10px; font-size: 12px; color: #475569;">{{item.srNo}}</td>
          <td style="padding: 10px; font-size: 12px;">{{item.description}}</td>
          <td style="padding: 10px; font-size: 12px; text-align: right;">{{item.quantity}}</td>
          <td style="padding: 10px; font-size: 12px; text-align: right;">{{item.rate}}</td>
          <td style="padding: 10px; font-size: 12px; text-align: right;">{{item.tax}}</td>
          <td class="invoice-amount" style="padding: 10px; font-size: 12px; text-align: right; font-weight: 500;">{{item.total}}</td>
        </tr>
        {{/items}}
      </tbody>
    </table>

    <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse; margin-bottom: 20px;">
      <tr>
        <td style="width: 55%; vertical-align: top; padding-right: 20px;">
          {{#if invoice.notes}}
          <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #64748b; margin-bottom: 4px;">Notes</div>
          <div style="font-size: 12px; color: #475569; line-height: 1.5;">{{invoice.notes}}</div>
          {{/if}}
          {{#if invoice.terms}}
          <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #64748b; margin-top: 12px; margin-bottom: 4px;">Terms</div>
          <div style="font-size: 12px; color: #475569; line-height: 1.5;">{{invoice.terms}}</div>
          {{/if}}
        </td>
        <td style="width: 45%; vertical-align: top;">
          <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse;">
            <tr>
              <td style="padding: 6px 0; font-size: 12px; color: #475569;">Subtotal</td>
              <td style="padding: 6px 0; font-size: 12px; text-align: right;">{{currency.symbol}} {{invoice.subtotal}}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; font-size: 12px; color: #475569;">{{tax.label}}</td>
              <td style="padding: 6px 0; font-size: 12px; text-align: right;">{{currency.symbol}} {{invoice.totalTax}}</td>
            </tr>
            <tr>
              <td class="invoice-total" style="padding: 10px 0; font-size: 14px; font-weight: bold; border-top: 2px solid {{theme.primaryColor}};">Total</td>
              <td class="invoice-total" style="padding: 10px 0; font-size: 14px; font-weight: bold; text-align: right; border-top: 2px solid {{theme.primaryColor}};">{{currency.symbol}} {{invoice.grandTotal}}</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>

    <div style="font-size: 12px; color: #475569; margin-bottom: 16px;">Amount in words: <strong>{{invoice.grandTotalInWords}}</strong></div>
    <div style="border-top: 1px solid #e2e8f0; padding-top: 12px; font-size: 11px; color: #94a3b8; text-align: center;">{{branding.footer}}</div>
  </div>
</body>
</html>`;

/* validate.js - Zod schema se request check karo.
   Use:  router.post("/x", validate({ body: mySchema }), controller)
   Validated values: req.body (body), req.valid.params, req.valid.query */
export function validate({ body, params, query } = {}) {
  return (req, res, next) => {
    req.valid = req.valid || {};
    if (body) req.body = body.parse(req.body ?? {}); // ZodError -> errorHandler 400 bana dega
    if (params) req.valid.params = params.parse(req.params);
    if (query) req.valid.query = query.parse(req.query);
    next();
  };
}

import { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import { query } from '../database/connection';

const getColumnsParamsSchema = z.object({
  boardId: z.string().uuid(),
});

const createColumnBodySchema = z.object({
  boardId: z.string().uuid(),
  title: z.string().min(1).max(50),
  hexColor: z.string().regex(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/, "Formato inválido"),
});

type GetColumnsParams = z.infer<typeof getColumnsParamsSchema>;
type CreateColumnBody = z.infer<typeof createColumnBodySchema>;

const columnsRoutes: FastifyPluginAsync = async (app) => {
  
  // GET /columns/:boardId (AGORA COM CARDS AGRUPADOS)
  app.get<{ Params: GetColumnsParams }>('/:boardId', async (request, reply) => {
    const params = getColumnsParamsSchema.parse(request.params);

    try {
      // Query Complexa: Busca colunas e agrupa seus cards em um array JSON
      const sql = `
        SELECT 
            c.id, 
            c.board_id as "boardId", 
            c.title, 
            c.order_index as "orderIndex", 
            c.hex_color as "hexColor",
            COALESCE(
              json_agg(
                json_build_object(
                  'id', cards.id,
                  'title', cards.title,
                  'description', cards.description,
                  'rankPosition', cards.rank_position,
                  'checklist', cards.checklist
                ) ORDER BY cards.rank_position ASC
              ) FILTER (WHERE cards.id IS NOT NULL),
              '[]'
            ) as cards
        FROM columns c
        LEFT JOIN cards ON c.id = cards.column_id
        WHERE c.board_id = $1
        GROUP BY c.id, c.order_index
        ORDER BY c.order_index ASC;
      `;

      const result = await query(sql, [params.boardId]);
      return result.rows;

    } catch (error) {
      request.log.error(error);
      return reply.code(500).send({ error: 'Erro ao buscar dados do board' });
    }
  });

  // POST /columns (Mantido igual)
  app.post<{ Body: CreateColumnBody }>('/', async (request, reply) => {
    const body = createColumnBodySchema.parse(request.body);
    try {
      const sql = `
        INSERT INTO columns (board_id, title, hex_color, order_index)
        VALUES ($1, $2, $3, COALESCE((SELECT MAX(order_index) FROM columns WHERE board_id = $1), 0) + 1)
        RETURNING id, board_id as "boardId", title, order_index as "orderIndex", hex_color as "hexColor";
      `;
      const result = await query(sql, [body.boardId, body.title, body.hexColor]);
      return reply.code(201).send(result.rows[0]);
    } catch (error) {
      request.log.error(error);
      return reply.code(500).send({ error: 'Erro ao criar coluna' });
    }
  });
};

export default columnsRoutes;
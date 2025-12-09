/* eslint-disable @typescript-eslint/no-unsafe-member-access */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { RMQ_SERVICES } from '@app/common';
import { ProjectStatus } from '@app/common/constants/enums';
import {
  CreateProjectDto,
  ProjectDto,
  UpdateProjectDto,
} from '@app/common/dto/projects';
import { USER_PATTERNS } from '@app/common/patterns/users';
import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ClientProxy } from '@nestjs/microservices';
import { InjectRepository } from '@nestjs/typeorm';
import { Project } from 'apps/projects/src/entities';
import { catchError, firstValueFrom, timeout } from 'rxjs';
import { Repository } from 'typeorm';

@Injectable()
export class ProjectsService {
  private readonly logger = new Logger(ProjectsService.name);

  constructor(
    @InjectRepository(Project) private projectsRepository: Repository<Project>,
    @Inject(RMQ_SERVICES.USERS) private usersClient: ClientProxy,
  ) {}

  async create(dto: CreateProjectDto): Promise<Project> {
    this.logger.log(`Received create project request: ${JSON.stringify(dto)}`);

    // 1) Verify user exists
    this.logger.log(`Verifying user with id: ${dto.userId}`);

    try {
      const user = await firstValueFrom(
        this.usersClient.send(USER_PATTERNS.FIND_ONE, dto.userId).pipe(
          timeout(5000), // Таймаут 5 секунд
          catchError((err) => {
            this.logger.error(
              `User service error while finding user ${dto.userId}: ${err.message}`,
            );
            throw new BadRequestException(`User service error: ${err.message}`);
          }),
        ),
      );

      if (!user) {
        this.logger.warn(`User not found: ${dto.userId}`);
        throw new BadRequestException('User not found');
      }
    } catch (error) {
      this.logger.error(
        `Failed to verify user ${dto.userId}: ${error.message}`,
      );
      throw new BadRequestException(`Failed to verify user: ${error.message}`);
    }

    this.logger.log(
      `Creating project entity from DTO (before status override): ${JSON.stringify(
        dto,
      )}`,
    );

    const project = this.projectsRepository.create({
      ...dto,
      status: ProjectStatus.Created,
    });

    this.logger.debug(
      `Project entity created (before save): ${JSON.stringify(project)}`,
    );

    // 3) Save project
    try {
      this.logger.log(`Saving project to database...`);
      const saved = await this.projectsRepository.save(project);
      this.logger.log(
        `Project saved successfully with id: ${saved.id}, userId: ${saved.userId}`,
      );
      this.logger.debug(`Saved project: ${JSON.stringify(saved)}`);
      return saved;
    } catch (error: any) {
      this.logger.error(
        `Error saving project for user ${dto.userId}: ${error.message}`,
      );
      throw error;
    }
    // return this.projectsRepository.save(project);
  }

  async findByUser(userId: string): Promise<Project[]> {
    return this.projectsRepository.find({ where: { userId } });
  }

  async findOne(id: string): Promise<Project> {
    const project = await this.projectsRepository.findOne({ where: { id } });

    if (!project) throw new NotFoundException('Project not found');

    return project;
  }

  async findAll(): Promise<ProjectDto[]> {
    return this.projectsRepository.find();
  }

  async update(updateDto: UpdateProjectDto): Promise<ProjectDto> {
    const { id, ...rest } = updateDto;
    const entity = await this.projectsRepository.preload({
      id,
      ...rest,
      status: rest.status ?? ProjectStatus.Pending,
    });

    if (!entity) {
      throw new NotFoundException('Project not found');
    }

    return this.projectsRepository.save(entity);
  }

  async softDelete(id: string): Promise<void> {
    const project = await this.findOne(id);

    project.active = false;

    await this.projectsRepository.save(project);
  }
}
